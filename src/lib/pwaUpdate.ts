/** Pure helpers for the user-controlled service worker update flow. */

/** A worker counts as a pending update only if a previous worker already controls the page. */
export function isPendingUpdate(
  workerState: string | undefined,
  hasController: boolean
): boolean {
  return hasController && (workerState === 'installed' || workerState === 'waiting')
}

/** Reload on controllerchange only for a swap of an existing controller, once. */
export function shouldReloadOnControllerChange(
  hadController: boolean,
  alreadyRefreshing: boolean,
  updateAccepted: boolean
): boolean {
  return hadController && updateAccepted && !alreadyRefreshing
}
