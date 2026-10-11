const ecrans = ["accueil", "bibliotheque", "licence", "blocage"];

function afficherEcran(nom) {
  // Montre l'écran demandé, cache les autres
  for (const e of ecrans) {
    document.getElementById("ecran-" + e).classList.toggle("d-none", e !== nom);
  }
  // Met en vert l'icône du menu correspondant
  for (const bouton of document.querySelectorAll("nav [data-ecran]")) {
    const actif = bouton.dataset.ecran === nom;
    bouton.classList.toggle("btn-success", actif);
    bouton.classList.toggle("btn-outline-secondary", !actif);
    bouton.classList.toggle("border-0", !actif);
  }
}

// Tous les boutons qui ont data-ecran="..." changent d'écran au clic
for (const bouton of document.querySelectorAll("[data-ecran]")) {
  bouton.addEventListener("click", () => afficherEcran(bouton.dataset.ecran));
}

// Écrit "Actif" (vert) ou "Expiré" (rouge) dans un badge
function appliquerEtat(badge, jeu) {
  badge.textContent = jeu.expire ? "Licence expirée" : "Licence active";
  badge.classList.add(jeu.expire ? "text-bg-danger" : "text-bg-success");
}

function lancer(jeu) {
  if (jeu.expire) {
    document.getElementById("nom-bloque").textContent = jeu.nom;
    afficherEcran("blocage");
  } else {
    console.log("Lancement de", jeu.nom, "(pas encore codé)");
  }
}

async function afficherJeux() {
  const jeux = await window.api.listerJeux();

  if (jeux.length === 0) {
    document.getElementById("vide").classList.remove("d-none");
    return;
  }

  // Carte "À la une" = le premier jeu de la liste
  const premier = jeux[0];
  document.getElementById("hero").classList.remove("d-none");
  document.getElementById("hero-nom").textContent = premier.nom;
  appliquerEtat(document.getElementById("hero-etat"), premier);
  document.getElementById("hero-jouer").addEventListener("click", () => lancer(premier));

  // Grille de la bibliothèque
  const liste = document.getElementById("liste");
  const modele = document.getElementById("modele-jeu");
  for (const jeu of jeux) {
    const carte = modele.content.cloneNode(true);
    carte.querySelector(".nom").textContent = jeu.nom;
    appliquerEtat(carte.querySelector(".etat"), jeu);
    carte.querySelector(".bouton-jouer").addEventListener("click", () => lancer(jeu));
    liste.appendChild(carte);
  }
}

afficherJeux();