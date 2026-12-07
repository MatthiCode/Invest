# Résiste & Investis

Petite application web (installable sur le téléphone) pour noter chaque fois que tu **résistes à une dépense**
(un café à 2 €, un snack à 1,50 €…) et voir combien tu as économisé — et donc combien tu peux **investir**.

## Fonctionnalités

- **Boutons rapides** : 0,50 €, 1 €, 2 €, 5 €, 10 €, 20 € — un appui et c'est noté.
- **Montant libre** (ex : `3,50`) et étiquette optionnelle (Café, Snack, Fast-food…).
- **Tableau de bord** : disponible à investir, total économisé, aujourd'hui / semaine / mois, nombre de tentations évitées.
- **« J'ai investi »** : quand tu places réellement l'argent, tu le notes et il est déduit du disponible.
- **Projection** : ce que deviendrait ton épargne si tu gardes ton rythme et que tu l'investis (rendement et durée réglables).
- **Annuler** : après chaque ajout ou investissement, un bouton « Annuler » apparaît quelques secondes. Dans l'historique, ✕ retire une entrée (avec « Rétablir » en cas d'erreur).
- **Sauvegarde** : export / import en JSON. Les données restent sur l'appareil (`localStorage`), rien n'est envoyé nulle part.
- Fonctionne **hors ligne** et s'installe comme une appli (PWA), style minimaliste noir & blanc (clair/sombre automatique).

## Lancer en local

Aucune dépendance, aucun build :

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

## Mettre l'appli sur ton téléphone

1. Héberge le dossier (le plus simple : **GitHub Pages** → Settings › Pages › déployer depuis la branche).
2. Ouvre l'URL sur ton téléphone.
3. **iPhone (Safari)** : Partager › « Sur l'écran d'accueil ».
   **Android (Chrome)** : menu ⋮ › « Installer l'application ».
