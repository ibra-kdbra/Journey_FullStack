import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'
import { containerKey } from './application/container'
import { createContainer } from './infrastructure/container'

import './assets/main.css'

const app = createApp(App)

// Composition root: the only place the store's dependencies are chosen.
app.provide(containerKey, createContainer())
app.use(createPinia())
app.use(router)

app.mount('#app')
