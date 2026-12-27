# AURA Native Windows GSMTC Media Bridge
# Uses Windows 10/11 Global System Media Transport Controls (WinRT).
# Outputs one compact JSON line per poll tick on stdout.
# Accepts one JSON command line on stdin: play | pause | toggle | next | prev | seek | select | quit

param(
  [int]$PollMs = 450
)

$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::InputEncoding = [System.Text.Encoding]::UTF8

Add-Type -AssemblyName System.Runtime.WindowsRuntime

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and
  $_.GetParameters().Count -eq 1 -and
  $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

function Await-WinRT($WinRtTask, $ResultType) {
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(3000) | Out-Null
  return $netTask.Result
}

function Await-Bool($WinRtTask) {
  return Await-WinRT $WinRtTask ([bool])
}

[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime] | Out-Null
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime] | Out-Null
[Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime] | Out-Null
[Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime] | Out-Null

function Emit-Json($Obj) {
  $json = $Obj | ConvertTo-Json -Compress -Depth 6
  [Console]::Out.WriteLine($json)
  [Console]::Out.Flush()
}

try {
  $manager = Await-WinRT ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
} catch {
  Emit-Json @{ type = 'error'; message = "GSMTC unavailable: $($_.Exception.Message)" }
  exit 1
}

if (-not $manager) {
  Emit-Json @{ type = 'error'; message = 'GSMTC session manager returned null' }
  exit 1
}

Emit-Json @{ type = 'ready' }

$preferredAppId = $null
$lastTrackKey = ''
$lastThumbDataUrl = $null
$lastPollStateKey = ''
$lastEmitTime = [DateTime]::UtcNow.AddSeconds(-10)
$prevPosMs = 0
$prevDurationMs = 0
$awaitingFreshTimeline = $false
$trackChangedAtMs = 0

function Get-ThumbnailDataUrl($thumbRef) {
  if (-not $thumbRef) { return $null }
  try {
    $stream = Await-WinRT ($thumbRef.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
    if (-not $stream -or $stream.Size -eq 0 -or $stream.Size -gt 3145728) { return $null }
    $size = [uint32]$stream.Size
    $reader = [Windows.Storage.Streams.DataReader]::new($stream.GetInputStreamAt(0))
    $loaded = Await-WinRT ($reader.LoadAsync($size)) ([uint32])
    if ($loaded -eq 0) {
      $reader.Dispose()
      $stream.Dispose()
      return $null
    }
    $bytes = New-Object byte[] $loaded
    $reader.ReadBytes($bytes)
    $contentType = if ($stream.ContentType) { $stream.ContentType } else { 'image/jpeg' }
    $reader.Dispose()
    $stream.Dispose()
    $b64 = [Convert]::ToBase64String($bytes)
    return "data:$contentType;base64,$b64"
  } catch {
    return $null
  }
}

function Get-TargetSession {
  $sessions = $manager.GetSessions()
  if (-not $sessions -or $sessions.Count -eq 0) { return $null }

  if ($preferredAppId) {
    foreach ($s in $sessions) {
      if ($s.SourceAppUserModelId -eq $preferredAppId) { return $s }
    }
  }

  $current = $manager.GetCurrentSession()
  if ($current) {
    try {
      $pb = $current.GetPlaybackInfo()
      if ($pb.PlaybackStatus -eq 'Playing') { return $current }
    } catch {}
  }

  foreach ($s in $sessions) {
    try {
      $pb = $s.GetPlaybackInfo()
      if ($pb.PlaybackStatus -eq 'Playing') { return $s }
    } catch {}
  }

  if ($current) { return $current }
  return $sessions[0]
}

function Handle-Command($line) {
  if ([string]::IsNullOrWhiteSpace($line)) { return $true }
  try {
    $cmd = $line | ConvertFrom-Json
  } catch {
    return $true
  }

  if ($cmd.cmd -eq 'quit') { return $false }
  if ($cmd.cmd -eq 'select') {
    if ($cmd.appId) { $script:preferredAppId = [string]$cmd.appId } else { $script:preferredAppId = $null }
    $script:lastPollStateKey = ''
    return $true
  }

  $session = Get-TargetSession
  if (-not $session) { return $true }

  try {
    switch ($cmd.cmd) {
      'play'   { Await-Bool ($session.TryPlayAsync()) | Out-Null }
      'pause'  { Await-Bool ($session.TryPauseAsync()) | Out-Null }
      'toggle' { Await-Bool ($session.TryTogglePlayPauseAsync()) | Out-Null }
      'next'   { Await-Bool ($session.TrySkipNextAsync()) | Out-Null }
      'prev'   { Await-Bool ($session.TrySkipPreviousAsync()) | Out-Null }
      'seek'   {
        $posMs = [double]$cmd.positionMs
        if ($posMs -lt 0) { $posMs = 0 }
        $ticks = [long]($posMs * 10000)
        Await-Bool ($session.TryChangePlaybackPositionAsync($ticks)) | Out-Null
      }
    }
    $script:lastPollStateKey = ''
  } catch {}
  return $true
}

# Non-blocking async stdin line reader
$stdinReader = [Console]::In
$readTask = $stdinReader.ReadLineAsync()

$running = $true
while ($running) {
  try {
    while ($readTask.IsCompleted) {
      $line = $readTask.Result
      if ($null -eq $line) {
        $running = $false
        break
      }
      $running = Handle-Command $line
      if (-not $running) { break }
      $readTask = $stdinReader.ReadLineAsync()
    }
    if (-not $running) { break }

    $sessions = $manager.GetSessions()
    $sessionList = @()
    if ($sessions) {
      foreach ($s in $sessions) {
        $appId = [string]$s.SourceAppUserModelId
        $st = 'Stopped'
        try { $st = [string]$s.GetPlaybackInfo().PlaybackStatus } catch {}
        $sessionList += @{ appId = $appId; status = $st }
      }
    }

    $session = Get-TargetSession
    if (-not $session) {
      $stateKey = 'none'
      if ($stateKey -ne $lastPollStateKey) {
        $lastPollStateKey = $stateKey
        $lastTrackKey = ''
        $lastThumbDataUrl = $null
        Emit-Json @{
          type = 'state'
          active = $false
          sessions = $sessionList
        }
      }
      Start-Sleep -Milliseconds $PollMs
      continue
    }

    $appId = [string]$session.SourceAppUserModelId
    $pbInfo = $session.GetPlaybackInfo()
    $timeline = $session.GetTimelineProperties()
    $props = Await-WinRT ($session.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])

    $title = if ($props -and $props.Title) { [string]$props.Title } else { '' }
    $artist = if ($props -and $props.Artist) { [string]$props.Artist } else { '' }
    $album = if ($props -and $props.AlbumTitle) { [string]$props.AlbumTitle } else { '' }
    $albumArtist = if ($props -and $props.AlbumArtist) { [string]$props.AlbumArtist } else { '' }
    $playbackStatus = if ($pbInfo) { [string]$pbInfo.PlaybackStatus } else { 'Stopped' }
    $isPlaying = $playbackStatus -eq 'Playing'
    $playbackRate = if ($pbInfo -and $null -ne $pbInfo.PlaybackRate) { [double]$pbInfo.PlaybackRate } else { 1.0 }

    $controls = $pbInfo.Controls
    $canPlay = if ($controls) { [bool]$controls.IsPlayEnabled } else { $false }
    $canPause = if ($controls) { [bool]$controls.IsPauseEnabled } else { $false }
    $canNext = if ($controls) { [bool]$controls.IsNextEnabled } else { $false }
    $canPrev = if ($controls) { [bool]$controls.IsPreviousEnabled } else { $false }
    $canSeek = if ($controls) { [bool]$controls.IsPlaybackPositionEnabled } else { $false }

    $startMs = if ($timeline) { $timeline.StartTime.TotalMilliseconds } else { 0 }
    $endMs = if ($timeline) { $timeline.EndTime.TotalMilliseconds } else { 0 }
    $posMs = if ($timeline) { ($timeline.Position - $timeline.StartTime).TotalMilliseconds } else { 0 }
    if ($posMs -lt 0) { $posMs = 0 }
    $durationMs = $endMs - $startMs
    if ($durationMs -lt 0) { $durationMs = 0 }

    $lastUpdatedUnixMs = 0
    if ($timeline -and $timeline.LastUpdatedTime) {
      $lastUpdatedUnixMs = [long]$timeline.LastUpdatedTime.ToUnixTimeMilliseconds()
      if ($isPlaying -and $lastUpdatedUnixMs -gt 0) {
        $elapsed = ([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() - $lastUpdatedUnixMs) * $playbackRate
        if ($elapsed -gt 0 -and $elapsed -lt 3600000) {
          $posMs = $posMs + $elapsed
        }
      }
    }
    if ($durationMs -gt 0 -and $posMs -gt $durationMs) { $posMs = $durationMs }

    $trackKey = "$appId|$title|$artist|$album"
    $thumbChanged = $false
    $nowUnixMs = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    if ($trackKey -ne $lastTrackKey -and ($title -or $artist)) {
      $hadPrev = ($lastTrackKey -ne '')
      $lastTrackKey = $trackKey
      $lastThumbDataUrl = if ($props -and $props.Thumbnail) { Get-ThumbnailDataUrl $props.Thumbnail } else { $null }
      $thumbChanged = $true

      if ($hadPrev) {
        $looksStale = ($durationMs -le 0) -or ($posMs -gt 5000 -and [math]::Abs($posMs - $prevPosMs) -lt 12000) -or ($prevDurationMs -gt 0 -and $posMs -gt 5000 -and [math]::Abs($posMs - $prevDurationMs) -lt 12000) -or ($durationMs -gt 0 -and $posMs -ge ($durationMs - 500))
        if ($looksStale) {
          $awaitingFreshTimeline = $true
          $trackChangedAtMs = $nowUnixMs
          $posMs = 0
          if ($durationMs -gt 0 -and $prevDurationMs -gt 0 -and [math]::Abs($durationMs - $prevDurationMs) -lt 1000) {
            $durationMs = 0
          }
        } else {
          $awaitingFreshTimeline = $false
        }
      }
    } elseif (-not $title -and -not $artist) {
      $lastTrackKey = ''
      $lastThumbDataUrl = $null
      $awaitingFreshTimeline = $false
      $prevPosMs = 0
      $prevDurationMs = 0
    } elseif ($awaitingFreshTimeline) {
      $fresh = ($posMs -lt 10000) -or ($posMs -lt ($prevPosMs - 15000)) -or (($nowUnixMs - $trackChangedAtMs) -gt 8000)
      if ($fresh) {
        $awaitingFreshTimeline = $false
      } else {
        $posMs = [math]::Max(0, $nowUnixMs - $trackChangedAtMs)
        if ($durationMs -gt 0 -and $prevDurationMs -gt 0 -and [math]::Abs($durationMs - $prevDurationMs) -lt 1000) {
          $durationMs = 0
        }
      }
    }

    if (-not $awaitingFreshTimeline) {
      $prevPosMs = $posMs
      if ($durationMs -gt 0) { $prevDurationMs = $durationMs }
    }

    $roundedPos = [math]::Floor($posMs / 1000)
    $stateKey = "$trackKey|$playbackStatus|$roundedPos|$([math]::Floor($durationMs / 1000))|$($sessionList.Count)"
    $msSinceEmit = ([DateTime]::UtcNow - $lastEmitTime).TotalMilliseconds

    if ($thumbChanged -or $stateKey -ne $lastPollStateKey -or ($isPlaying -and $msSinceEmit -ge 900)) {
      $lastPollStateKey = $stateKey
      $lastEmitTime = [DateTime]::UtcNow
      $payload = @{
        type = 'state'
        active = $true
        appId = $appId
        title = $title
        artist = $artist
        album = $album
        albumArtist = $albumArtist
        playbackStatus = $playbackStatus
        isPlaying = $isPlaying
        playbackRate = $playbackRate
        positionMs = [math]::Round($posMs)
        durationMs = [math]::Round($durationMs)
        capturedAtMs = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
        canPlay = $canPlay
        canPause = $canPause
        canNext = $canNext
        canPrev = $canPrev
        canSeek = $canSeek
        sessions = $sessionList
      }
      if ($thumbChanged) {
        $payload.artworkDataUrl = $lastThumbDataUrl
        $payload.artworkChanged = $true
      }
      Emit-Json $payload
    }
  } catch {
    # Keep bridge resilient across transient session switches
  }

  Start-Sleep -Milliseconds $PollMs
}
