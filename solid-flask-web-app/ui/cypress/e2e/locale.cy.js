describe('locale', () => {
  it('Switch language to japanese', () => {
    cy.visit('/')

    cy.getByCy('landing-title').should('contain.text', 'This is your web application')

    cy.getByCy('language-selector').click()
    cy.getByCy('language-ja').click()

    cy.getByCy('landing-title').should('contain.text', 'ウェブアプリケーション')
  })
})
