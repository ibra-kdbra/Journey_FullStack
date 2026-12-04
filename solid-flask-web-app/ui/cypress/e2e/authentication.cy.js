const LOGIN_FAILED = 'Could not login with the given email and password'

describe('authentication', () => {
  beforeEach(() => {
    cy.resetDatabase()
    cy.visit('/')
  })

  it('Login as admin', () => {
    cy.login('admin@test.nl', 'admin')

    cy.location('pathname').should('eq', '/home')
  })

  it('Register new user', () => {
    cy.register('test@test.nl', 'Testing1')

    cy.location('pathname').should('eq', '/home')
  })

  it('Logout', () => {
    cy.login('admin@test.nl', 'admin')
    cy.location('pathname').should('eq', '/home')

    cy.logout()

    cy.getByCy('landing-title').should('be.visible')
  })

  it('Forgot password', () => {
    cy.getByCy('nav-login').click()
    cy.getByCy('login-forgot-password').click()
    cy.location('pathname').should('eq', '/forgot-password')

    cy.getByCy('forgot-password-form').within(() => {
      cy.getByCy('input-email').type('admin@test.nl')
      cy.getByCy('forgot-password-submit').click()
      cy.getByCy('alert')
        .should('have.class', 'alert-success')
        .and('contain.text', 'reset')
    })
  })

  it('Login failed with incorrect password', () => {
    cy.login('admin@test.nl', 'test')

    cy.getByCy('login-modal').find('[data-cy="alert"]').should('contain.text', LOGIN_FAILED)
    cy.location('pathname').should('eq', '/')
  })

  it('Register failed email already exists', () => {
    cy.register('admin@test.nl', 'Testing1')

    cy.getByCy('register-modal')
      .find('[data-cy="alert"]')
      .should('contain.text', 'An account with this email already exists')
    cy.location('pathname').should('eq', '/')
  })

  it('Change password', () => {
    cy.login('admin@test.nl', 'admin')
    cy.location('pathname').should('eq', '/home')

    cy.openAccountPage()
    cy.getByCy('account-change-password').click()
    cy.getByCy('change-password-modal').within(() => {
      cy.getByCy('input-currentPassword').type('admin')
      cy.getByCy('input-newPassword').type('Testing1')
      cy.getByCy('input-confirmNewPassword').type('Testing1')
      cy.getByCy('change-password-submit').click()
    })
    cy.getByCy('change-password-modal').should('not.have.class', 'modal-open')

    cy.logout()

    // The old password no longer works, the new one does.
    cy.login('admin@test.nl', 'admin')
    cy.getByCy('login-modal').find('[data-cy="alert"]').should('contain.text', LOGIN_FAILED)
    cy.getByCy('login-modal').find('[data-cy="input-password"]').clear()
    cy.getByCy('login-modal').find('[data-cy="input-password"]').type('Testing1')
    cy.getByCy('login-submit').click()
    cy.location('pathname').should('eq', '/home')
  })

  it('Delete own account', () => {
    cy.register('test@test.nl', 'Testing1')
    cy.location('pathname').should('eq', '/home')

    cy.openAccountPage()
    cy.getByCy('account-delete').click()
    cy.getByCy('delete-account-modal').within(() => {
      cy.getByCy('delete-account-confirm').click()
    })
    // The session is gone, so the protected /home route sends us back.
    cy.location('pathname').should('eq', '/')
    cy.getByCy('landing-title').should('be.visible')

    // And so is the account.
    cy.login('test@test.nl', 'Testing1')
    cy.getByCy('login-modal').find('[data-cy="alert"]').should('contain.text', LOGIN_FAILED)
  })
})
