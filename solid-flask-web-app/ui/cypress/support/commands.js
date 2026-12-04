// Selectors are `data-cy` attributes set in ui/src, never CSS structure, so
// restyling a component does not break the specs.
const cy_ = (name) => `[data-cy="${name}"]`

Cypress.Commands.add('getByCy', (name, options) => cy.get(cy_(name), options))

// Drops and recreates the API's SQLite database with the fixture admin user.
Cypress.Commands.add('resetDatabase', () => cy.task('resetDatabase'))

Cypress.Commands.add('login', (email, password) => {
  cy.getByCy('nav-login').click()
  cy.getByCy('login-modal').within(() => {
    cy.getByCy('input-email').type(email)
    cy.getByCy('input-password').type(password)
    cy.getByCy('login-submit').click()
  })
})

Cypress.Commands.add('register', (email, password) => {
  cy.getByCy('nav-register').click()
  cy.getByCy('register-modal').within(() => {
    cy.getByCy('input-email').type(email)
    cy.getByCy('input-password').type(password)
    cy.getByCy('input-checkPassword').type(password)
    cy.getByCy('register-submit').click()
  })
})

Cypress.Commands.add('logout', () => {
  cy.getByCy('profile-menu').click()
  cy.getByCy('profile-logout').click()
  cy.location('pathname').should('eq', '/')
})

Cypress.Commands.add('openAdminPanel', () => {
  cy.getByCy('profile-menu').click()
  cy.getByCy('profile-admin').click()
  cy.location('pathname').should('eq', '/admin-panel')
})

Cypress.Commands.add('openAccountPage', () => {
  cy.getByCy('profile-menu').click()
  cy.getByCy('profile-account').click()
  cy.location('pathname').should('eq', '/account')
})

// Creates a user through the admin panel's "create user" modal.
Cypress.Commands.add('createUserAsAdmin', (email, password, { isAdmin = false } = {}) => {
  cy.getByCy('admin-create-user').click()
  cy.getByCy('create-user-modal').within(() => {
    cy.getByCy('input-email').type(email)
    cy.getByCy('input-password').type(password)
    if (isAdmin) {
      cy.getByCy('input-isAdmin').check()
    }
    cy.getByCy('create-user-submit').click()
  })
  cy.getByCy(`admin-user-row-${email}`).should('exist')
})
