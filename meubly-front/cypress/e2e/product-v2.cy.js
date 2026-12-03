// Fiche produit v2 sur la stack locale : liste -> fiche -> changement de variante -> clic sortant.
describe("Fiche produit v2", () => {
  it("ouvre la fiche depuis la liste, change de variante, lien d'offre trace", () => {
    cy.visit("/produits?multi=true");
    cy.get('a[href^="/produit/"]').first().click();
    cy.location("pathname").should("match", /^\/produit\//);
    cy.get("h1").should("not.be.empty");

    cy.contains("a", "Voir l’offre").should("have.attr", "href").and("include", "/api/v1/out/");

    // Le premier produit (plus grosse economie) a plusieurs variantes dans les donnees locales.
    cy.get("#variant-picker option").should("have.length.greaterThan", 1);
    cy.get("#variant-picker option")
      .eq(1)
      .then((option) => {
        cy.get("#variant-picker").select(option.val());
        cy.location("search").should("include", `variante=${option.val()}`);
        cy.get("#variant-picker").should("have.value", option.val());
      });
    cy.contains("Meilleur prix").should("be.visible");
  });

  it("produit inconnu : message et retour a la liste", () => {
    cy.visit("/produit/00000000-0000-4000-8000-000000000000");
    cy.contains("Produit introuvable").should("be.visible");
    cy.contains("a", "Voir tous les produits").should("have.attr", "href", "/produits");
  });
});
