const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('deskling', {
  state: () => ipcRenderer.invoke('desk:state'),
  action: (message) => ipcRenderer.invoke('desk:action', message),
  speak: (text) => ipcRenderer.invoke('desk:speak', text),
  onState: (listener) => {
    const receive = (_event, state) => listener(state)
    ipcRenderer.on('desk:state', receive)
    return () => ipcRenderer.removeListener('desk:state', receive)
  },
  onTab: (listener) => {
    const receive = (_event, tab) => listener(tab)
    ipcRenderer.on('desk:tab', receive)
    return () => ipcRenderer.removeListener('desk:tab', receive)
  },
})
