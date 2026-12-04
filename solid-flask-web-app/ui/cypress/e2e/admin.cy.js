const LOGIN_FAILED = 'Could not login with the given email and password'

describe('admin', () => {
  beforeEach(() => {
    cy.resetDatabase()
    cy.visit('/')
    cy.login('admin@test.nl', 'admin')
    cy.location('pathname').should('eq', '/home')
    cy.openAdminPanel()
  })

  it('Create new user', () => {
    cy.createUserAsAdmin('test@test.nl', 'Testing1')

    // The new user can log in.
    cy.logout()
    cy.login('test@test.nl', 'Testing1')
    cy.location('pathname').should('eq', '/home')
  })

  it('Create another admin', () => {
    cy.createUserAsAdmin('admin2@test.nl', 'Testing1', { isAdmin: true })

    cy.logout()
    cy.login('admin2@test.nl', 'Testing1')
    cy.location('pathname').should('eq', '/home')

    // An admin sees the admin panel entry in the profile menu.
    cy.openAdminPanel()
  })

  it('Delete user', () => {
    cy.createUserAsAdmin('test@test.nl', 'Testing1')

    cy.getByCy('admin-user-row-test@test.nl').find('[data-cy="admin-delete-user"]').click()
    cy.getByCy('delete-user-modal').within(() => {
      cy.getByCy('delete-user-confirm').click()
    })
    cy.getByCy('admin-user-row-test@test.nl').should('not.exist')

    // The deleted user can no longer log in.
    cy.logout()
    cy.login('test@test.nl', 'Testing1')
    cy.getByCy('login-modal').find('[data-cy="alert"]').should('contain.text', LOGIN_FAILED)
  })
})
