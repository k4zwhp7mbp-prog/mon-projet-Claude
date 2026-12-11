# Vidéo 02 : Un mois de posts Facebook en 10 minutes

Première publication de la Page « Les astuces de Kol » (facebook.com/dixminutes.chrono).

- Format : Reel Facebook vertical 9:16 (1080 x 1920), 45,2 s. Moins de 90 s, donc Reel.
- Version 2 (11/12) : intro de présentation de la Page, « programme-euh » traîné supprimé (étape 3 reformulée),
  appel à l'action reformulé (« Commente » était compris « Commande »), sous-titres calés sur les temps réels des mots.
- Sujet inspiré de « Simple Social Media System for Beginners » (Sabrina Ramonov, 11/12/2026) :
  on reprend l'idée (l'IA prépare un mois de publications), pas son script ni ses images. Notre
  angle : version gratuite et locale (un café fictif à Lomé), sans l'outil payant Blotato.
- Écrans : maquettes illustrées et fictives (`maquettes/ecrans.html`), aucune donnée réelle.
- Voix : voix clonée du studio, nettoyée automatiquement.

## Outils cités (vérifiés le 11/12/2026)

| Outil | Prix | Togo | Affiliation |
| ----- | ---- | ---- | ----------- |
| Claude (claude.ai, version gratuite) | 0 FCFA | Pays pris en charge (liste officielle Anthropic) | Non |
| Meta Business Suite, Planificateur | 0 FCFA | Oui (Page Facebook + Instagram) | Non |
| Blotato (outil de la vidéo source, non cité dans la nôtre) | 29 $/mois (~17 500 FCFA), essai 7 j avec carte | Non vérifié | 50 % du 1er paiement seulement, e-mail pro exigé, mode de paiement non précisé |

Blotato n'est pas recommandé pour l'instant : trop cher pour notre audience, commission unique.

## Texte à l'écran (par scène)

| # | Scène | Voix off | Texte à l'écran |
| - | ----- | -------- | --------------- |
| 1 | Accroche (2,6 s) | Un mois de posts Facebook, prêt en 10 minutes. | Un mois de posts prêt en ~~8 h~~ → 10 min |
| 2 | Intro (5,6 s) | Moi, c'est Kol. Chaque semaine, une astuce IA pour gagner des heures. C'est parti ! | Logo K, Bienvenue sur Les astuces de Kol, L'IA qui te fait gagner des heures, 1 astuce IA chaque semaine |
| 3 | Étape 1/3 | Sur Claude, en version gratuite, demande un calendrier de 30 jours. Donne ton activité, ta ville et tes clients. | Ton calendrier + prompt tapé |
| 4 | Étape 2/3 | Demande-lui de rédiger chaque post, avec le texte, trois hashtags et une idée de photo. | Fais rédiger les posts |
| 5 | Étape 3/3 | Dans Meta Business Suite, ouvre le Planificateur. Colle le texte, choisis la date, puis valide l'envoi. | Programme dans Meta, clic sur Programmer |
| 6 | Résultat | Ton mois est programmé, sans payer d'outil. Relis juste chaque post avant de valider. | Mois programmé, ✓ 8 h gagnées |
| 7 | Appel à l'action | Écris CALENDRIER en commentaire, et je t'envoie le prompt complet. Suis la page pour d'autres astuces IA. | Commente CALENDRIER, + Suis la page |

## Vignettes

Dans `vignettes/` (source : `vignette.html`, rendu Chrome headless) :
- `vignette-1080x1920.png` : couverture du Reel (texte dans la zone 4:5 centrale, que le fil recadre) ;
- `vignette-1080x1350.png` : version fil ; `vignette-1080x1080.png` : carré (partage, groupes) ;
- `mockup-fil-facebook.jpg`, `mockup-reel-smartphone.jpg` : mises en situation.

Concept : le calendrier qui se remplit tout seul, le chrono « 8 h » barré remplacé par « 10 min ».

## Légende Facebook (à coller)

Tu passes tes dimanches à chercher quoi publier sur ta Page ? ⏱️

Voici comment préparer un mois entier de publications en 10 minutes, gratuitement :
1️⃣ Demande à Claude un calendrier de 30 jours (ton activité, ta ville, tes clients)
2️⃣ Fais-lui rédiger chaque post : texte, hashtags, idée de photo
3️⃣ Programme tout dans Meta Business Suite > Planificateur

Résultat : 12 publications prêtes, et toi tu t'occupes de tes clients.
Conseil : relis chaque post avant de le programmer, c'est toi qui gardes la main.

💬 Commente CALENDRIER et je t'envoie le prompt complet.
👉 Suis la page pour d'autres astuces IA qui font gagner du temps.

## Hashtags

#IA #Productivité #Claude #MetaBusinessSuite #ReseauxSociaux #CommunityManager #Entrepreneuriat #PME #Lomé #Togo #AfriqueFrancophone #AstucesIA

## Réglages de publication

- Publier en **Reel** depuis la Page « Les astuces de Kol » (vérifier le profil actif : le même
  compte gère d'autres Pages).
- Activer l'étiquette **« Infos sur l'IA » / contenu généré par IA** : la voix off est une voix
  clonée réaliste, Meta demande de le signaler.
- Couverture : téléverser `vignette-1080x1920.png` comme miniature personnalisée du Reel.
- Meilleur créneau de départ : 12 h - 13 h ou 19 h - 21 h (heure de Lomé), puis ajuster avec les
  statistiques après 7 jours.

## Réponse aux commentaires « CALENDRIER » (prompt complet)

Message à envoyer en privé (ou en réponse) :

> Voici le prompt 👇 Remplace ce qui est entre crochets.
>
> Tu es mon community manager. J'ai [ton activité] à [ta ville]. Mes clients : [qui ils sont].
> Mon objectif ce mois-ci : [plus de clients en semaine / lancer un produit / fidéliser].
> 1. Propose un calendrier Facebook de 30 jours, 3 publications par semaine, dans un tableau :
>    date, thème, format (photo, Reel, carrousel, texte), objectif.
> 2. Varie les thèmes : coulisses, conseils utiles, offres, avis clients, questions à la communauté.
> 3. Ensuite, rédige chaque publication : un texte de 3 à 5 lignes avec une accroche dans la
>    première ligne, 3 hashtags dont un local, une idée de photo ou de vidéo simple à faire au
>    téléphone, et une question pour faire réagir.
> Ton : chaleureux, simple, en français.
>
> Puis programme-les dans Meta Business Suite > Planificateur. Relis chaque post avant de valider !

## Sources

- Vidéo source : https://www.youtube.com/watch?v=SlXCqp3w0KE
- Pays pris en charge par Claude : https://www.anthropic.com/supported-countries
- Planificateur Meta Business Suite : https://www.lilachbullock.com/meta-business-suite-planner/
- Prix Blotato : https://www.blotato.com/pricing.md
- Affiliation Blotato : https://help.blotato.com/settings/affiliates
