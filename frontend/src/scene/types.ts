export type BoardId = 'ask' | 'lesson' | 'progress'

export type LockKey =
  | '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
  | 'back'
  | 'enter'

export type LockStatus = 'idle' | 'checking' | 'error' | 'open'
