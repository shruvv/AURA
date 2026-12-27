import {
  app,
  BrowserWindow,
  desktopCapturer,
  globalShortcut,
  ipcMain,
  net,
  protocol,
  screen,
  session,
  shell
} from 'electron'
import { join, extname } from 'path'
import { pathToFileURL } from 'url'
import { createPlatformMediaBridge } from './mediaAdapter'
import { CompanionMusicWindow } from './musicWindow'
import { SpotifyConnectService, buildSpotifyPlaybackState } from './spotifyService'
import { isSameCanonicalTrack } from '../../src/services/lyrics/lyricsMatcher'
import {
  authorizeLocalPaths,
  isAuthorizedLocalPath,
  pickLocalFiles,
  pickLocalFolder,
  scanLocalFolders,
  toAuraMediaUrl
} from './localLibrary'
import {
  clearLyricsCache,
  getCachedLyrics,
  lrclibFetchBest,
  lrclibFetchById,
  lrclibSearch,
  setCachedLyrics
} from './lyricsCache'
import {
  loadPersistedData,
  saveLastPlayback,
  saveLocalTracks,
  saveOffset,
  savePlaylists,
  saveRecent,
  saveSettings
} from './settingsStore'
import type { CompanionService, FloatingPayload, LyricsDocument, PlaybackState } from '../../src/types/aura'

// Register custom media scheme as privileged before ready
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'aura-media',
    privileges: {
      secure: true,
      standard: true,
      supportFetchAPI: true,
      stream: true
    }
  }
])

let mainWindow: BrowserWindow | null = null
let floatingWindow: BrowserWindow | null = null
let latestFloatingPayload: FloatingPayload | null = null
let isQuitting = false

const mediaBridge = createPlatformMediaBridge()
const companion = new CompanionMusicWindow()
const spotify = new SpotifyConnectService()

let lastCompanionState: PlaybackState | null = null
let lastSpotifyState: PlaybackState | null = null

function shutdownApp(): void {
  if (isQuitting) return
  isQuitting = true

  try {
    globalShortcut.unregisterAll()
  } catch {
    // ignore
  }

  mediaBridge.stop(true)
  companion.close(true)
  spotify.stop()

  if (floatingWindow && !floatingWindow.isDestroyed()) {
    floatingWindow.destroy()
  }
  floatingWindow = null

  // Force-close any remaining auxiliary/popup BrowserWindows owned by AURA
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) {
      win.removeAllListeners('close')
      win.destroy()
    }
  }
  mainWindow = null
  app.quit()
}

function emitWindowState(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  mainWindow.webContents.send('window:state-change', {
    maximized: mainWindow.isMaximized(),
    fullscreen: mainWindow.isFullScreen(),
    focused: mainWindow.isFocused()
  })
}

function isAuraOwnGsmtcSession(appId: string | null): boolean {
  if (!appId) return false
  const lower = appId.toLowerCase()
  return lower.includes('electron') || lower.includes('com.aura.ambient') || lower === 'aura' || lower.endsWith('\\aura.exe')
}

function getMergedPlaybackState(): PlaybackState {
  const base = mediaBridge.getState()
  const companionOpen = companion.isOpen()
  const companionService = companion.getService()

  if (companionOpen && lastCompanionState?.track) {
    const baseIsSameSong = Boolean(base.track && isSameCanonicalTrack(lastCompanionState.track, base.track))
    const baseIsOwnCompanion = isAuraOwnGsmtcSession(base.activeAppId)
    if (lastCompanionState.isPlaying || !base.isPlaying || baseIsSameSong || baseIsOwnCompanion) {
      return {
        ...lastCompanionState,
        sessions: base.sessions,
        bridgeAvailable: base.bridgeAvailable,
        bridgeError: base.bridgeError,
        companionOpen,
        companionService
      }
    }
  }

  // Prefer Spotify Connect when playing, or when GSMTC has nothing active
  if (lastSpotifyState?.track && (lastSpotifyState.isPlaying || (!base.isPlaying && !base.track))) {
    return {
      ...lastSpotifyState,
      sessions: base.sessions,
      bridgeAvailable: base.bridgeAvailable,
      bridgeError: base.bridgeError,
      companionOpen,
      companionService
    }
  }

  return {
    ...base,
    companionOpen,
    companionService
  }
}

function broadcastPlayback(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  mainWindow.webContents.send('media:update', getMergedPlaybackState())
}

function clampWindowToDisplays(win: BrowserWindow | null): void {
  if (!win || win.isDestroyed() || win.isFullScreen() || win.isMaximized()) return
  const bounds = win.getBounds()
  const target = screen.getDisplayMatching(bounds).workArea
  const width = Math.min(bounds.width, target.width)
  const height = Math.min(bounds.height, target.height)
  const x = Math.max(target.x, Math.min(bounds.x, target.x + target.width - width))
  const y = Math.max(target.y, Math.min(bounds.y, target.y + target.height - height))
  if (x !== bounds.x || y !== bounds.y || width !== bounds.width || height !== bounds.height) {
    win.setBounds({ x, y, width, height })
  }
}

function createMainWindow(): void {
  const primary = screen.getPrimaryDisplay().workAreaSize
  const width = Math.min(1680, Math.max(960, Math.round(primary.width * 0.86)))
  const height = Math.min(1020, Math.max(620, Math.round(primary.height * 0.88)))

  mainWindow = new BrowserWindow({
    width,
    height,
    minWidth: Math.min(920, primary.width),
    minHeight: Math.min(600, primary.height),
    frame: false,
    show: false,
    backgroundColor: '#09090e',
    title: 'AURA',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  })

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
    emitWindowState()
  })

  mainWindow.on('maximize', emitWindowState)
  mainWindow.on('unmaximize', emitWindowState)
  mainWindow.on('enter-full-screen', emitWindowState)
  mainWindow.on('leave-full-screen', emitWindowState)
  mainWindow.on('focus', emitWindowState)
  mainWindow.on('blur', emitWindowState)

  mainWindow.on('close', () => {
    if (!isQuitting) {
      shutdownApp()
    }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
    if (!isQuitting) {
      shutdownApp()
    }
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url).catch(() => {})
    }
    return { action: 'deny' }
  })

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const devUrl = process.env.ELECTRON_RENDERER_URL
    const allowed = url.startsWith('file://') || (devUrl ? url.startsWith(devUrl) : false)
    if (!allowed) event.preventDefault()
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(`${process.env.ELECTRON_RENDERER_URL}/index.html`)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

async function openFloatingWindow(): Promise<void> {
  if (floatingWindow && !floatingWindow.isDestroyed()) {
    floatingWindow.show()
    floatingWindow.focus()
    return
  }

  const persisted = await loadPersistedData()
  const { floatingWidth, floatingHeight, floatingAlwaysOnTop, floatingClickThrough } = persisted.settings
  const display = screen.getPrimaryDisplay().workArea

  floatingWindow = new BrowserWindow({
    width: Math.max(320, Math.min(1200, floatingWidth || 560)),
    height: Math.max(120, Math.min(520, floatingHeight || 190)),
    x: Math.round(display.x + (display.width - (floatingWidth || 560)) / 2),
    y: Math.round(display.y + display.height - (floatingHeight || 190) - 48),
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: true,
    skipTaskbar: false,
    alwaysOnTop: floatingAlwaysOnTop,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  if (floatingClickThrough) {
    floatingWindow.setIgnoreMouseEvents(true, { forward: true })
  }

  floatingWindow.on('closed', () => {
    floatingWindow = null
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('floating:open-change', false)
    }
  })

  floatingWindow.webContents.on('will-navigate', (event, url) => {
    const devUrl = process.env.ELECTRON_RENDERER_URL
    const allowed = url.startsWith('file://') || (devUrl ? url.startsWith(devUrl) : false)
    if (!allowed) event.preventDefault()
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    floatingWindow.loadURL(`${process.env.ELECTRON_RENDERER_URL}/floating.html`)
  } else {
    floatingWindow.loadFile(join(__dirname, '../renderer/floating.html'))
  }

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('floating:open-change', true)
  }
}

function registerIpc(): void {
  // Window controls
  ipcMain.handle('window:minimize', () => mainWindow?.minimize())
  ipcMain.handle('window:maximize-toggle', () => {
    if (!mainWindow) return false
    if (mainWindow.isMaximized()) mainWindow.unmaximize()
    else mainWindow.maximize()
    return mainWindow.isMaximized()
  })
  ipcMain.handle('window:close', () => {
    shutdownApp()
  })
  ipcMain.handle('window:is-maximized', () => mainWindow?.isMaximized() ?? false)
  ipcMain.handle('window:set-fullscreen', (_e, enabled: boolean) => {
    if (!mainWindow) return false
    mainWindow.setFullScreen(Boolean(enabled))
    emitWindowState()
    return mainWindow.isFullScreen()
  })
  ipcMain.handle('window:is-fullscreen', () => mainWindow?.isFullScreen() ?? false)

  // Media bridge
  ipcMain.handle('media:get-state', () => getMergedPlaybackState())
  ipcMain.handle('media:command', async (_e, cmd, positionMs?: number) => {
    const merged = getMergedPlaybackState()
    if (merged.sourceKind === 'companion' && companion.isOpen()) {
      return companion.command(cmd, positionMs)
    }
    if (merged.sourceKind === 'spotify') {
      const res = await spotify.command(cmd, positionMs, merged.isPlaying)
      return res.ok
    }
    return mediaBridge.command(cmd, positionMs)
  })
  ipcMain.handle('media:set-volume', async (_e, volume: number) => {
    const safeVol = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.82))
    const merged = getMergedPlaybackState()
    if (merged.sourceKind === 'companion' && companion.isOpen()) {
      const ok = await companion.setVolume(safeVol)
      return { ok, supported: true }
    }
    if (merged.sourceKind === 'spotify') {
      if (!merged.controls.canVolume) {
        return {
          ok: false,
          supported: false,
          error: 'Spotify volume control requires Spotify Premium and a supported active device.'
        }
      }
      const res = await spotify.setVolume(safeVol)
      return { ok: res.ok, supported: true, error: res.error }
    }
    if (merged.sourceKind === 'gsmtc') {
      return {
        ok: false,
        supported: false,
        error: 'External Windows media apps manage their own volume.'
      }
    }
    // Keep companion default volume in sync even before a companion window opens
    void companion.setVolume(safeVol)
    return { ok: true, supported: true }
  })
  ipcMain.handle('media:select-session', (_e, appId: string | null) => {
    mediaBridge.selectSession(appId)
  })

  // Companion YT Music / YouTube window
  ipcMain.handle('companion:open', (_e, service: CompanionService, searchQuery?: string) => {
    companion.open(service, searchQuery)
  })
  ipcMain.handle('companion:close', () => companion.close())
  ipcMain.handle('companion:focus', () => companion.focus())
  ipcMain.handle('companion:command', (_e, cmd, positionMs?: number) => companion.command(cmd, positionMs))
  ipcMain.on('companion:media-report', (_e, raw) => {
    companion.handlePreloadUpdate(raw)
  })

  // Spotify Connect (OAuth PKCE, user-supplied Client ID)
  ipcMain.handle('spotify:get-status', () => spotify.getStatus())
  ipcMain.handle('spotify:set-client-id', async (_e, clientId: string) => {
    const next = spotify.setClientId(clientId)
    const persisted = await loadPersistedData()
    await saveSettings({ ...persisted.settings, spotifyClientId: next.clientId })
    return next
  })
  ipcMain.handle('spotify:login', async (_e, clientId?: string) => {
    const res = await spotify.login(clientId)
    if (res.status.clientId) {
      const persisted = await loadPersistedData()
      await saveSettings({ ...persisted.settings, spotifyClientId: res.status.clientId })
    }
    return res
  })
  ipcMain.handle('spotify:logout', () => spotify.logout())
  ipcMain.handle('spotify:command', async (_e, cmd, positionMs?: number) => {
    const merged = getMergedPlaybackState()
    return spotify.command(cmd, positionMs, merged.isPlaying)
  })

  // Lyrics
  ipcMain.handle('lyrics:fetch-best', (_e, query) => lrclibFetchBest(query))
  ipcMain.handle('lyrics:fetch-by-id', (_e, id: number) => lrclibFetchById(id))
  ipcMain.handle('lyrics:search', (_e, query: string) => lrclibSearch(query))
  ipcMain.handle('lyrics:get-cache', (_e, key: string) => getCachedLyrics(key))
  ipcMain.handle('lyrics:set-cache', (_e, doc: LyricsDocument) => setCachedLyrics(doc))
  ipcMain.handle('lyrics:clear-cache', () => clearLyricsCache())

  // Local audio library
  ipcMain.handle('local:pick-files', () => pickLocalFiles(mainWindow))
  ipcMain.handle('local:pick-folder', () => pickLocalFolder(mainWindow))
  ipcMain.handle('local:scan-folders', (_e, folders: string[]) => scanLocalFolders(folders))
  ipcMain.handle('local:get-media-url', (_e, filePath: string) => {
    if (!filePath || typeof filePath !== 'string') return null
    return toAuraMediaUrl(filePath)
  })

  // Floating lyrics window
  ipcMain.handle('floating:toggle', async () => {
    if (floatingWindow && !floatingWindow.isDestroyed()) {
      floatingWindow.close()
      return false
    }
    await openFloatingWindow()
    return true
  })
  ipcMain.handle('floating:open', () => openFloatingWindow())
  ipcMain.handle('floating:close', () => {
    if (floatingWindow && !floatingWindow.isDestroyed()) floatingWindow.close()
  })
  ipcMain.handle('floating:is-open', () => Boolean(floatingWindow && !floatingWindow.isDestroyed()))
  ipcMain.handle('floating:get-latest-state', () => latestFloatingPayload)
  ipcMain.on('floating:push-state', (_e, payload: FloatingPayload) => {
    latestFloatingPayload = payload
    if (floatingWindow && !floatingWindow.isDestroyed()) {
      floatingWindow.webContents.send('floating:state', payload)
    }
  })
  ipcMain.handle('floating:set-options', (_e, opts: {
    alwaysOnTop?: boolean
    clickThrough?: boolean
    opacity?: number
    width?: number
    height?: number
  }) => {
    if (!floatingWindow || floatingWindow.isDestroyed()) return
    if (typeof opts.alwaysOnTop === 'boolean') {
      floatingWindow.setAlwaysOnTop(opts.alwaysOnTop, 'floating')
    }
    if (typeof opts.clickThrough === 'boolean') {
      floatingWindow.setIgnoreMouseEvents(opts.clickThrough, { forward: true })
    }
    if (typeof opts.width === 'number' || typeof opts.height === 'number') {
      const [cw, ch] = floatingWindow.getSize()
      floatingWindow.setSize(
        Math.max(320, Math.min(1200, Math.round(opts.width ?? cw))),
        Math.max(120, Math.min(520, Math.round(opts.height ?? ch)))
      )
    }
  })
  ipcMain.on('floating:remote-command', (_e, cmd) => {
    if (cmd?.type === 'close') {
      floatingWindow?.close()
      return
    }
    if (cmd?.type === 'focus-main') {
      if (mainWindow && !mainWindow.isDestroyed()) {
        if (mainWindow.isMinimized()) mainWindow.restore()
        mainWindow.show()
        mainWindow.focus()
      }
      return
    }
    if (cmd?.type === 'set-click-through' && floatingWindow && !floatingWindow.isDestroyed()) {
      floatingWindow.setIgnoreMouseEvents(Boolean(cmd.value), { forward: true })
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('floating:remote-command', cmd)
    }
  })

  // Persistence store
  ipcMain.handle('store:load', async () => {
    const data = await loadPersistedData()
    authorizeLocalPaths(data.localTracks.map((t) => t.filePath ?? '').filter(Boolean))
    return data
  })
  ipcMain.handle('store:save-settings', (_e, settings) => saveSettings(settings))
  ipcMain.handle('store:save-playlists', (_e, playlists) => savePlaylists(playlists))
  ipcMain.handle('store:save-recent', (_e, recent) => saveRecent(recent))
  ipcMain.handle('store:save-local-tracks', (_e, tracks) => {
    authorizeLocalPaths((tracks ?? []).map((t: { filePath?: string }) => t.filePath ?? '').filter(Boolean))
    return saveLocalTracks(tracks)
  })
  ipcMain.handle('store:save-offset', (_e, trackKey: string, offsetMs: number) => saveOffset(trackKey, offsetMs))
  ipcMain.handle('store:save-last-playback', (_e, last) => saveLastPlayback(last))

  // System
  ipcMain.handle('system:open-external', (_e, url: string) => {
    if (typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) {
      return shell.openExternal(url)
    }
    return Promise.resolve()
  })
  ipcMain.handle('system:get-info', () => ({
    version: app.getVersion(),
    platform: process.platform,
    userDataPath: app.getPath('userData')
  }))
}

function registerShortcuts(): void {
  const send = (action: 'toggle' | 'next' | 'prev' | 'floating' | 'fullscreen') => {
    mainWindow?.webContents.send('system:global-shortcut', action)
  }
  try {
    globalShortcut.register('CommandOrControl+Shift+L', () => {
      if (floatingWindow && !floatingWindow.isDestroyed()) floatingWindow.close()
      else openFloatingWindow()
      send('floating')
    })
  } catch {
    // non-fatal if shortcut already claimed
  }
}

app.whenReady().then(async () => {
  // Enable optional Windows loopback audio capture only from AURA's main window
  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    const senderUrl = request.frame?.url ?? ''
    const devUrl = process.env.ELECTRON_RENDERER_URL
    const trusted =
      request.frame === mainWindow?.webContents.mainFrame &&
      (senderUrl.startsWith('file://') || (devUrl ? senderUrl.startsWith(devUrl) : false))
    if (!trusted) {
      callback({})
      return
    }
    desktopCapturer
      .getSources({ types: ['screen'] })
      .then((sources) => {
        if (sources[0]) {
          callback({ video: sources[0], audio: 'loopback' })
        } else {
          callback({})
        }
      })
      .catch(() => callback({}))
  })

  // Secure local media streaming protocol
  const MIME_MAP: Record<string, string> = {
    '.mp3': 'audio/mpeg',
    '.flac': 'audio/flac',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.m4a': 'audio/mp4',
    '.aac': 'audio/aac',
    '.opus': 'audio/opus',
    '.webm': 'audio/webm'
  }
  protocol.handle('aura-media', async (request) => {
    try {
      const url = new URL(request.url)
      const filePath = url.searchParams.get('path') ?? ''
      if (!filePath || !isAuthorizedLocalPath(filePath)) {
        return new Response('Forbidden', { status: 403 })
      }
      const res = await net.fetch(pathToFileURL(filePath).toString())
      const headers = new Headers(res.headers)
      const mime = MIME_MAP[extname(filePath).toLowerCase()]
      if (mime) headers.set('content-type', mime)
      return new Response(res.body, { status: res.status, headers })
    } catch {
      return new Response('Not Found', { status: 404 })
    }
  })

  mediaBridge.on('update', () => broadcastPlayback())
  spotify.on('status-change', (status) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('spotify:status-change', status)
    }
  })
  spotify.on('media-update', (upd) => {
    if (!upd.active || !upd.track) {
      lastSpotifyState = null
    } else {
      lastSpotifyState = buildSpotifyPlaybackState(
        upd,
        mediaBridge.getState(),
        companion.isOpen(),
        companion.getService()
      )
    }
    broadcastPlayback()
  })
  companion.on('state-change', (info) => {
    if (!info.open) lastCompanionState = null
    mainWindow?.webContents.send('companion:state-change', info)
    broadcastPlayback()
  })
  companion.on('media-update', (upd) => {
    if (!upd.active || !upd.track) {
      lastCompanionState = null
    } else {
      lastCompanionState = {
        track: upd.track,
        isPlaying: upd.isPlaying,
        status: upd.isPlaying ? 'Playing' : 'Paused',
        positionMs: upd.positionMs,
        durationMs: upd.durationMs,
        playbackRate: upd.playbackRate,
        capturedAtMs: upd.capturedAtMs,
        sourceKind: 'companion',
        activeAppId: upd.service,
        sessions: mediaBridge.getState().sessions,
        controls: {
          canPlay: true,
          canPause: true,
          canNext: true,
          canPrev: true,
          canSeek: true
        },
        bridgeAvailable: mediaBridge.getState().bridgeAvailable,
        bridgeError: mediaBridge.getState().bridgeError,
        companionOpen: true,
        companionService: upd.service
      }
    }
    broadcastPlayback()
  })

  screen.on('display-metrics-changed', () => {
    clampWindowToDisplays(mainWindow)
    clampWindowToDisplays(floatingWindow)
  })
  screen.on('display-removed', () => {
    clampWindowToDisplays(mainWindow)
    clampWindowToDisplays(floatingWindow)
  })

  registerIpc()
  registerShortcuts()
  createMainWindow()

  const persisted = await loadPersistedData()
  void companion.setVolume(persisted.settings.volume)
  if (persisted.settings.preferredGsmtcAppId) {
    mediaBridge.selectSession(persisted.settings.preferredGsmtcAppId)
  }
  mediaBridge.start()
  void spotify.init(persisted.settings.spotifyClientId || '')

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

app.on('before-quit', () => {
  if (!isQuitting) {
    shutdownApp()
  }
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
  mediaBridge.stop(true)
  companion.close(true)
  spotify.stop()
})

app.on('window-all-closed', () => {
  mediaBridge.stop(true)
  companion.close(true)
  spotify.stop()
  app.quit()
})
