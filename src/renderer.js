const ecrans = ["accueil", "bibliotheque", "licence", "blocage"];

function afficherEcran(nom) {
  for (const e of ecrans) {
    document.getElementById("ecran-" + e).classList.toggle("d-none", e !== nom);
  }
  for (const bouton of document.querySelectorAll("nav [data-ecran]")) {
    const actif = bouton.dataset.ecran === nom;
    bouton.classList.toggle("btn-success", actif);
    bouton.classList.toggle("btn-outline-secondary", !actif);
    bouton.classList.toggle("border-0", !actif);
  }
}

for (const bouton of document.querySelectorAll("[data-ecran]")) {
  bouton.addEventListener("click", () => afficherEcran(bouton.dataset.ecran));
}

function dateFr(texte) {
  return new Date(texte).toLocaleDateString("fr-FR");
}

function appliquerEtat(badge, jeu) {
  badge.classList.remove("text-bg-success", "text-bg-danger");
  if (jeu.licence.valide) {
    badge.textContent = "Actif · " + jeu.licence.joursRestants + " j";
    badge.classList.add("text-bg-success");
  } else {
    badge.textContent = "Licence expirée";
    badge.classList.add("text-bg-danger");
  }
}

async function lancer(jeu) {
  if (!jeu.licence.valide) {
    document.getElementById("nom-bloque").textContent = jeu.nom;
    afficherEcran("blocage");
    return;
  }
  const resultat = await window.api.lancerJeu(jeu.id);
  if (!resultat.ok) alert(resultat.message);
}

async function afficherJeux() {
  const jeux = await window.api.listerJeux();
  jeux.sort((a, b) => b.ajoutLe - a.ajoutLe); // du plus récent au plus ancien

  const liste = document.getElementById("liste");
  const accueilListe = document.getElementById("accueil-liste");
  const listeLicence = document.getElementById("licence-liste");
  liste.innerHTML = "";
  accueilListe.innerHTML = "";
  listeLicence.innerHTML = "";

  document.getElementById("vide").classList.toggle("d-none", jeux.length > 0);
  document.getElementById("hero").classList.toggle("d-none", jeux.length === 0);

  const actifs = jeux.filter((j) => j.licence.valide).length;
  document.getElementById("accueil-licence").textContent =
    actifs + " jeu(x) actif(s) sur " + jeux.length;
  const icone = document.getElementById("accueil-icone");
  icone.classList.toggle("text-success", actifs > 0);
  icone.classList.toggle("text-danger", actifs === 0);

  if (jeux.length === 0) return;

  // Carte "À la une" = le jeu le plus récent
  const premier = jeux[0];
  document.getElementById("hero-nom").textContent = premier.nom;
  const heroImage = document.getElementById("hero-image");
  heroImage.classList.toggle("d-none", !premier.image);
  if (premier.image) heroImage.src = premier.image;
  appliquerEtat(document.getElementById("hero-etat"), premier);
  document.getElementById("hero-jouer").onclick = () => lancer(premier);

  // Accueil, ligne 2 : tous les autres jeux
  for (const jeu of jeux.slice(1)) {
    accueilListe.appendChild(creerCarte(jeu));
  }

  for (const jeu of jeux) {
    // Carte de la bibliothèque
    liste.appendChild(creerCarte(jeu));

    // Ligne de l'écran Licence
    const li = document.createElement("li");
    li.className = "list-group-item bg-transparent d-flex justify-content-between align-items-center";
    const nom = document.createElement("span");
    nom.textContent = jeu.nom;
    if (jeu.licence.valide) {
      const fin = document.createElement("small");
      fin.className = "text-secondary ms-2";
      fin.textContent = "jusqu'au " + dateFr(jeu.licence.dernierJour);
      nom.appendChild(fin);
    }
    const etat = document.createElement("span");
    etat.className = "badge rounded-pill";
    appliquerEtat(etat, jeu);
    li.append(nom, etat);
    listeLicence.appendChild(li);
  }
}

// Bouton "Ajouter un jeu"
document.getElementById("ajouter-jeu").addEventListener("click", async () => {
  const bouton = document.getElementById("ajouter-jeu");
  const message = document.getElementById("message-ajout");

  bouton.disabled = true;
  bouton.textContent = "Copie en cours…";
  const resultat = await window.api.ajouterJeu();
  bouton.disabled = false;
  bouton.innerHTML = '<i class="bi bi-plus-lg me-1"></i>Ajouter un jeu';

  if (resultat.annule) return;

  message.textContent = resultat.message;
  message.classList.remove("d-none", "alert-success", "alert-danger");
  message.classList.add(resultat.ok ? "alert-success" : "alert-danger");
  if (resultat.ok) afficherJeux();
});

// Écran Licence : identifiant du PC et activation d'un code
window.api.idPC().then((id) => {
  document.getElementById("id-pc").value = id;
});

document.getElementById("copier-id").addEventListener("click", () => {
  navigator.clipboard.writeText(document.getElementById("id-pc").value);
});

document.getElementById("activer-code").addEventListener("click", async () => {
  const champ = document.getElementById("champ-code");
  const message = document.getElementById("message-code");
  const resultat = await window.api.activerCode(champ.value);

  message.textContent = resultat.message;
  message.classList.remove("text-success", "text-danger");
  message.classList.add(resultat.ok ? "text-success" : "text-danger");

  if (resultat.ok) {
    champ.value = "";
    afficherJeux();
  }
});

function creerCarte(jeu) {
  const carte = document.getElementById("modele-jeu").content.cloneNode(true);
  carte.querySelector(".nom").textContent = jeu.nom;
  appliquerEtat(carte.querySelector(".etat"), jeu);
  carte.querySelector(".bouton-jouer").addEventListener("click", () => lancer(jeu));

  if (jeu.image) {
    const img = carte.querySelector(".image");
    img.src = jeu.image;
    img.classList.remove("d-none");
    carte.querySelector(".icone").classList.add("d-none");
  }
  return carte;
}

afficherJeux();