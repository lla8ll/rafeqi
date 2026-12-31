// Exclude detached apps from backups, restore and both directions of cloud sync.
export const detachedKey = key => /^(rafeqi|yawmi):(family|goals):/.test(key)
