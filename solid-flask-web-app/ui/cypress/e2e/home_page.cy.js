describe('LandingPage', () => {
  it('Visit LandingPage', () => {
    cy.visit('/')

    cy.getByCy('landing-title').should('contain.text', 'This is your web application')
    cy.getByCy('nav-login').should('be.visible')
    cy.getByCy('nav-register').should('be.visible')
  })
})
