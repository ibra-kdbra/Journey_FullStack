export type Subscriber = {
  id?: string
  email: Email
  // Assigned by the persistence layer (the database default), so a subscriber
  // that has not been stored yet - or one held by the in-memory repository - has none.
  created_at?: string
}

// Decision: the entity trusts its inputs. Validate with createEmail(email)
// before calling this; createSubscriber itself performs no validation.
export const createSubscriber = (email: Email, id?: string, created_at?: string): Subscriber => {
  return { id, email, created_at }
}
