describe("Page d'accueil", () => {
  beforeEach(() => {
    cy.visit("http://localhost:5173");
  });
  // test de la page d'accueil
  it("should display the header with navigation", () => {
    cy.get("header").should("be.visible");
    cy.get("nav").should("be.visible");
  });
  // Parcours complet apres la bascule : accueil -> recherche -> fiche -> lien marchand.
  it("recherche depuis l'accueil puis ouvre une fiche produit", () => {
    cy.get('[data-testid="search-bar"] input').first().type("Chaise Demo{enter}");
    cy.location("pathname").should("eq", "/produits");
    cy.location("search").should("include", "q=Chaise");
    cy.get('a[href^="/produit/"]').first().click();
    cy.location("pathname").should("match", /^\/produit\//);
    cy.contains("a", "Voir l’offre").should("have.attr", "href").and("include", "/api/v1/out/");
  });
  it("redirige les anciennes adresses du catalogue vers /produits", () => {
    cy.visit("/resultat-recherche?q=lampe");
    cy.location("pathname").should("eq", "/produits");
    cy.location("search").should("include", "q=lampe");
    cy.visit("/product-detail/123");
    cy.location("pathname").should("eq", "/produits");
  });
  // test du footer
  it("should display footer", () => {
    cy.get("footer").should("be.visible");
  });
  // test du bouton de thème
  it("should have theme toggle button", () => {
    // Vérifier que le basculeur de thème est présent et visible
    cy.get('[data-testid="theme-toggle"]').should("be.visible");

    // Vérifier que le bouton est cliquable
    cy.get('[data-testid="theme-toggle"]').should("not.be.disabled");

    // Vérifier que le bouton a un titre (accessibilité)
    cy.get('[data-testid="theme-toggle"]').should("have.attr", "title");
  });
});
