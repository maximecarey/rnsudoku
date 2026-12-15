import AsyncStorage from "@react-native-async-storage/async-storage";

import { createGameStorage } from "@/utils/game-storage";

export const persistedGame = createGameStorage(AsyncStorage);
