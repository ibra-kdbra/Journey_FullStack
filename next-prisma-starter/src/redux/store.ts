import { configureStore } from '@reduxjs/toolkit'

import { userApi } from '@/redux/api'
import config from '@/config/default'

const reducer = {
	[userApi.reducerPath]: userApi.reducer,
}

/**
 *
 * @returns redux toolkit store
 */
const createStore = () =>
	configureStore({
		reducer,
		devTools: !config.isProduction,
		middleware: (getDefaultMiddleware) => {
			return getDefaultMiddleware({
				serializableCheck: false,
			}).concat(userApi.middleware)
		},
	})

const store = createStore()

export type AppState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch

export default store
