// The only thing the page can ask of the computer: to be given the book that was opened with Storeys.
const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('desk', { onOpen: (f) => { ipcRenderer.on('open', (_, x) => f({ name: x.name, data: x.data })); ipcRenderer.send('listening') } })
