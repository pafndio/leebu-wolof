/* Prépare le dossier public/ : seuls les fichiers de l'application y sont copiés.
   Le serveur ne sert que ce dossier, donc .git, node_modules, les scripts et les
   fichiers de configuration ne sont jamais accessibles depuis le site.
   Ajoutez ici tout nouveau fichier ou dossier nécessaire à l'application. */
"use strict";
var fs = require("fs");
var path = require("path");

var RACINE = path.resolve(__dirname, "..");
var SORTIE = path.join(RACINE, "public");
var A_PUBLIER = [
  "index.html",
  "config.js",
  "manifest.webmanifest",
  "service-worker.js",
  "css",
  "js",
  "data",
  "assets",
  "push"
];

fs.rmSync(SORTIE, { recursive: true, force: true });
fs.mkdirSync(SORTIE);
A_PUBLIER.forEach(function (nom) {
  var source = path.join(RACINE, nom);
  if (!fs.existsSync(source)) throw new Error("Fichier manquant pour le site : " + nom);
  fs.cpSync(source, path.join(SORTIE, nom), { recursive: true });
});
console.log("public/ prêt (" + A_PUBLIER.length + " éléments).");
