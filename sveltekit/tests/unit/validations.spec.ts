import { describe, it, expect } from 'vitest';
import { registrationSchema } from '../../src/lib/validations/auth';

const base = {
  email: 'jane@example.com',
  firstName: 'Jane',
  lastName: 'Doe',
  password: 'abcdefg1',
  passwordConfirmation: 'abcdefg1'
};

describe('registrationSchema', () => {
  it('accepts a normal registration', () => {
    expect(registrationSchema.safeParse(base).success).toBe(true);
  });

  it('accepts emails that merely contain "test"', () => {
    expect(registrationSchema.safeParse({ ...base, email: 'contest@example.com' }).success).toBe(true);
  });

  it('accepts non-ASCII names', () => {
    const r = registrationSchema.safeParse({ ...base, firstName: 'Zoë', lastName: "O'Brien-José" });
    expect(r.success).toBe(true);
  });

  it('still rejects digits in names and plus-tagged emails', () => {
    expect(registrationSchema.safeParse({ ...base, firstName: 'Jane2' }).success).toBe(false);
    expect(registrationSchema.safeParse({ ...base, email: 'a+b@example.com' }).success).toBe(false);
  });
});
