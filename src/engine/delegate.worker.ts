import { botAction } from './bots'
import type { GameState } from './model'
self.onmessage = (e: MessageEvent<GameState>) =>
  self.postMessage(botAction(e.data))
