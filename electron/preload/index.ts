import { contextBridge, ipcRenderer } from 'electron'
import type {
  AuraApi,
  CompanionService,
  FloatingPayload,
  LyricsDocument,
  PlaybackState,
  SpotifyStatus
} from '../../src/types/aura'

const api: AuraApi = {
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    maximizeToggle: () => ipcRenderer.invoke('window:maximize-toggle'),
    close: () => ipcRenderer.invoke('window:close'),
    isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
    setFullscreen: (enabled) => ipcRenderer.invoke('window:set-fullscreen', enabled),
    isFullscreen: () => ipcRenderer.invoke('window:is-fullscreen'),
    onStateChange: (cb) => {
      const listener = (_e: unknown, state: { maximized: boolean; fullscreen: boolean; focused: boolean }) => cb(state)
      ipcRenderer.on('window:state-change', listener)
      return () => ipcRenderer.removeListener('window:state-change', listener)
    }
  },
  media: {
    getState: () => ipcRenderer.invoke('media:get-state'),
    command: (cmd, positionMs) => ipcRenderer.invoke('media:command', cmd, positionMs),
    setVolume: (volume) => ipcRenderer.invoke('media:set-volume', volume),
    selectSession: (appId) => ipcRenderer.invoke('media:select-session', appId),
    onUpdate: (cb) => {
      const listener = (_e: unknown, state: PlaybackState) => cb(state)
      ipcRenderer.on('media:update', listener)
      return () => ipcRenderer.removeListener('media:update', listener)
    }
  },
  companion: {
    open: (service, searchQuery) => ipcRenderer.invoke('companion:open', service, searchQuery),
    close: () => ipcRenderer.invoke('companion:close'),
    focus: () => ipcRenderer.invoke('companion:focus'),
    command: (cmd, positionMs) => ipcRenderer.invoke('companion:command', cmd, positionMs),
    onStateChange: (cb) => {
      const listener = (_e: unknown, info: { open: boolean; service: CompanionService }) => cb(info)
      ipcRenderer.on('companion:state-change', listener)
      return () => ipcRenderer.removeListener('companion:state-change', listener)
    }
  },
  spotify: {
    getStatus: () => ipcRenderer.invoke('spotify:get-status'),
    setClientId: (clientId) => ipcRenderer.invoke('spotify:set-client-id', clientId),
    login: (clientId) => ipcRenderer.invoke('spotify:login', clientId),
    logout: () => ipcRenderer.invoke('spotify:logout'),
    command: (cmd, positionMs) => ipcRenderer.invoke('spotify:command', cmd, positionMs),
    onStatusChange: (cb) => {
      const listener = (_e: unknown, status: SpotifyStatus) => cb(status)
      ipcRenderer.on('spotify:status-change', listener)
      return () => ipcRenderer.removeListener('spotify:status-change', listener)
    }
  },
  lyrics: {
    fetchBest: (query) => ipcRenderer.invoke('lyrics:fetch-best', query),
    fetchById: (id) => ipcRenderer.invoke('lyrics:fetch-by-id', id),
    search: (query) => ipcRenderer.invoke('lyrics:search', query),
    getCache: (key) => ipcRenderer.invoke('lyrics:get-cache', key),
    setCache: (doc: LyricsDocument) => ipcRenderer.invoke('lyrics:set-cache', doc),
    clearCache: () => ipcRenderer.invoke('lyrics:clear-cache')
  },
  local: {
    pickFiles: () => ipcRenderer.invoke('local:pick-files'),
    pickFolder: () => ipcRenderer.invoke('local:pick-folder'),
    scanFolders: (folders) => ipcRenderer.invoke('local:scan-folders', folders),
    getMediaUrl: (filePath) => ipcRenderer.invoke('local:get-media-url', filePath)
  },
  floating: {
    toggle: () => ipcRenderer.invoke('floating:toggle'),
    open: () => ipcRenderer.invoke('floating:open'),
    close: () => ipcRenderer.invoke('floating:close'),
    isOpen: () => ipcRenderer.invoke('floating:is-open'),
    pushState: (payload: FloatingPayload) => ipcRenderer.send('floating:push-state', payload),
    getLatestState: () => ipcRenderer.invoke('floating:get-latest-state'),
    setOptions: (opts) => ipcRenderer.invoke('floating:set-options', opts),
    onState: (cb) => {
      const listener = (_e: unknown, payload: FloatingPayload) => cb(payload)
      ipcRenderer.on('floating:state', listener)
      return () => ipcRenderer.removeListener('floating:state', listener)
    },
    onOpenChange: (cb) => {
      const listener = (_e: unknown, open: boolean) => cb(open)
      ipcRenderer.on('floating:open-change', listener)
      return () => ipcRenderer.removeListener('floating:open-change', listener)
    },
    onRemoteCommand: (cb) => {
      const listener = (
        _e: unknown,
        cmd: {
          type: 'toggle' | 'next' | 'prev' | 'close' | 'set-click-through' | 'set-opacity' | 'focus-main'
          value?: number | boolean
        }
      ) => cb(cmd)
      ipcRenderer.on('floating:remote-command', listener)
      return () => ipcRenderer.removeListener('floating:remote-command', listener)
    },
    sendRemoteCommand: (cmd) => ipcRenderer.send('floating:remote-command', cmd)
  },
  store: {
    load: () => ipcRenderer.invoke('store:load'),
    saveSettings: (settings) => ipcRenderer.invoke('store:save-settings', settings),
    savePlaylists: (playlists) => ipcRenderer.invoke('store:save-playlists', playlists),
    saveRecent: (recent) => ipcRenderer.invoke('store:save-recent', recent),
    saveLocalTracks: (tracks) => ipcRenderer.invoke('store:save-local-tracks', tracks),
    saveOffset: (trackKey, offsetMs) => ipcRenderer.invoke('store:save-offset', trackKey, offsetMs),
    saveLastPlayback: (last) => ipcRenderer.invoke('store:save-last-playback', last)
  },
  system: {
    openExternal: (url) => ipcRenderer.invoke('system:open-external', url),
    getInfo: () => ipcRenderer.invoke('system:get-info'),
    onGlobalShortcut: (cb) => {
      const listener = (_e: unknown, action: 'toggle' | 'next' | 'prev' | 'floating' | 'fullscreen') => cb(action)
      ipcRenderer.on('system:global-shortcut', listener)
      return () => ipcRenderer.removeListener('system:global-shortcut', listener)
    }
  }
}

contextBridge.exposeInMainWorld('aura', api)
