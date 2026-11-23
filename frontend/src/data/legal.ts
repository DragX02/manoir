export const A_COMPLETER = 'À COMPLÉTER'

export const editeur = {
  nom: `${A_COMPLETER} : nom et prénom de l’éditeur`,
  adresse: `${A_COMPLETER} : adresse postale`,
  contact: `${A_COMPLETER} : adresse e-mail de contact`,
  formation: `${A_COMPLETER} : nom de l’établissement et de la formation`,
  dateMiseAJour: `${A_COMPLETER} : date de dernière mise à jour`,
}

export const quotaParJour = 30

export type Bloc =
  | { type: 'paragraphe'; texte: string }
  | { type: 'liste'; elements: string[] }

export type SousSection = { id: string; titre: string; blocs: Bloc[] }

export type SectionLegale = {
  id: string
  titre: string
  introduction: string
  sousSections: SousSection[]
}

const p = (texte: string): Bloc => ({ type: 'paragraphe', texte })
const l = (...elements: string[]): Bloc => ({ type: 'liste', elements })

export const sections: SectionLegale[] = [
  {
    id: 'mentions-legales',
    titre: 'Mentions légales',
    introduction:
      'Le Manoir Valcourt est un projet pédagogique, réalisé dans le cadre d’une formation. Il n’a aucun but commercial.',
    sousSections: [
      {
        id: 'editeur',
        titre: 'Éditeur du site',
        blocs: [
          p(`Éditeur : ${editeur.nom}.`),
          p(`Adresse : ${editeur.adresse}.`),
          p(`Contact : ${editeur.contact}.`),
          p(`Formation : ${editeur.formation}.`),
          p(
            'Le site est un projet d’étudiant réalisé à des fins d’apprentissage. Il n’est pas exploité par une entreprise.',
          ),
        ],
      },
      {
        id: 'hebergement',
        titre: 'Hébergement',
        blocs: [
          p(
            'Le site est auto-hébergé : il tourne sur un serveur géré avec Coolify, derrière un tunnel Cloudflare qui relaie le trafic jusqu’au serveur.',
          ),
          p(`Lieu d’hébergement et coordonnées de l’hébergeur : ${A_COMPLETER}.`),
        ],
      },
      {
        id: 'propriete-intellectuelle',
        titre: 'Propriété intellectuelle',
        blocs: [
          p(
            'Le code, le nom « Le Manoir Valcourt », le logo et les illustrations du site appartiennent à leur auteur, sauf mention contraire.',
          ),
          p(
            'Les textes générés par l’IA (thèmes, mises en scène, indices) sont produits à la demande du joueur. Ils servent au jeu et ne doivent pas être présentés comme l’œuvre d’un auteur humain.',
          ),
          p(`Licences des composants et ressources tierces : ${A_COMPLETER}.`),
        ],
      },
    ],
  },
  {
    id: 'confidentialite',
    titre: 'Politique de confidentialité',
    introduction:
      'Cette politique explique quelles données personnelles nous traitons, pourquoi, et quels sont vos droits, conformément au règlement général sur la protection des données (RGPD).',
    sousSections: [
      {
        id: 'responsable',
        titre: 'Responsable du traitement',
        blocs: [
          p(`Le responsable du traitement est l’éditeur du site : ${editeur.nom}.`),
          p(`Contact pour toute question sur vos données : ${editeur.contact}.`),
        ],
      },
      {
        id: 'donnees',
        titre: 'Données collectées et finalités',
        blocs: [
          l(
            'Compte : pseudo, adresse e-mail et mot de passe. Le mot de passe est conservé sous forme hachée, nous ne pouvons pas le lire. Finalité : créer votre compte et vous connecter.',
            'Parties : vos parties, votre progression, vos points et vos résolutions d’énigmes. Finalité : faire fonctionner le jeu.',
            'Texte envoyé à l’IA : l’idée de thème que vous saisissez et les messages que vous écrivez au guide. Finalité : générer le thème, la mise en scène et les indices.',
            'Demandes refusées : si un texte saisi est jugé suspect par nos protections, une copie tronquée est gardée avec la raison du refus. Finalité : protéger le service.',
            'Journal des appels à l’IA : modèle utilisé, nombre de jetons, coût, durée et réussite ou échec. Ce journal ne contient pas le texte échangé. Finalité : appliquer la limite quotidienne et suivre les coûts.',
            'E-mails de service : adresse e-mail et lien à usage unique, pour la vérification de l’adresse et la réinitialisation du mot de passe.',
          ),
        ],
      },
      {
        id: 'base-legale',
        titre: 'Base légale',
        blocs: [
          l(
            'Exécution du service que vous avez demandé : compte, parties, e-mails de service.',
            'Intérêt légitime : sécurité du service, lutte contre les abus, limite quotidienne.',
          ),
          p('Nous n’utilisons pas vos données à des fins publicitaires et nous ne les vendons pas.'),
        ],
      },
      {
        id: 'conservation',
        titre: 'Durée de conservation',
        blocs: [
          p(
            'Les données de votre compte et de vos parties sont conservées tant que votre compte existe. Elles sont supprimées quand vous supprimez votre compte.',
          ),
          p(
            `Durée de conservation du journal des appels à l’IA et des demandes refusées : ${A_COMPLETER}.`,
          ),
        ],
      },
      {
        id: 'destinataires',
        titre: 'Destinataires et sous-traitants',
        blocs: [
          l(
            'OpenRouter : reçoit les textes envoyés à l’IA et les transmet au modèle de langage choisi. Nos requêtes demandent au fournisseur de ne pas conserver ni réutiliser les données pour l’entraînement.',
            'Ollama : service d’IA auto-hébergé, utilisé pour une partie des générations. Les textes ne quittent pas notre infrastructure. Utilisation en production : à confirmer par l’éditeur.',
            'Resend : envoie les e-mails de vérification et de réinitialisation, et reçoit pour cela votre adresse e-mail.',
            'Cloudflare : relaie le trafic entre votre navigateur et notre serveur.',
            'Hébergement : serveur auto-hébergé de l’éditeur.',
          ),
          p(
            'Nous demandons aux fournisseurs d’IA de ne pas conserver ni réutiliser les données, mais nous ne pouvons pas garantir ce qui se passe chez eux. C’est pourquoi il ne faut pas écrire de données personnelles dans les champs envoyés à l’IA.',
          ),
        ],
      },
      {
        id: 'transferts',
        titre: 'Transferts hors de l’Union européenne',
        blocs: [
          p(
            `Certains sous-traitants peuvent traiter des données hors de l’Union européenne. Garanties applicables à chacun (clauses contractuelles types ou décision d’adéquation) : ${A_COMPLETER}.`,
          ),
        ],
      },
      {
        id: 'cookies',
        titre: 'Cookies',
        blocs: [
          p(
            'Le site utilise uniquement des cookies strictement nécessaires à son fonctionnement :',
          ),
          l(
            'Cookie de session : vous garde connecté.',
            'Cookie de protection CSRF : empêche qu’un autre site agisse à votre place.',
          ),
          p(
            'Nous n’utilisons ni cookie de mesure d’audience, ni traceur, ni publicité. Ces cookies sont exemptés de consentement, c’est pourquoi le site n’affiche pas de bandeau.',
          ),
        ],
      },
      {
        id: 'droits',
        titre: 'Vos droits',
        blocs: [
          p('Vous avez le droit de :'),
          l(
            'accéder à vos données ;',
            'les faire rectifier ;',
            'les faire effacer ;',
            'les recevoir dans un format réutilisable (portabilité) ;',
            'vous opposer à un traitement fondé sur l’intérêt légitime.',
          ),
          p(
            `Pour exercer un droit, écrivez à ${editeur.contact}. Nous répondons dans un délai d’un mois. Nous pouvons vous demander de prouver votre identité.`,
          ),
          p(
            'Vous pouvez modifier votre pseudo, votre e-mail et votre mot de passe, et supprimer votre compte, depuis la page « Mon compte ». La suppression est définitive et efface vos parties et leur progression.',
          ),
        ],
      },
      {
        id: 'reclamation',
        titre: 'Réclamation',
        blocs: [
          p(
            'Vous pouvez introduire une réclamation auprès de l’Autorité de protection des données (APD), rue de la Presse 35, 1000 Bruxelles, sur autoriteprotectiondonnees.be.',
          ),
        ],
      },
    ],
  },
  {
    id: 'conditions',
    titre: 'Conditions d’utilisation',
    introduction: 'En utilisant le site, vous acceptez les conditions suivantes.',
    sousSections: [
      {
        id: 'usage',
        titre: 'Usage du service',
        blocs: [
          p(
            'Le Manoir Valcourt est un jeu d’énigmes. Utilisez le service de façon normale et respectueuse.',
          ),
        ],
      },
      {
        id: 'limites',
        titre: 'Limites d’utilisation',
        blocs: [
          p(
            `Pour maîtriser les coûts, le nombre de générations par IA est limité par joueur : ${quotaParJour} sur une période de 24 heures. Cette limite peut changer.`,
          ),
        ],
      },
      {
        id: 'interdictions',
        titre: 'Ce qui est interdit',
        blocs: [
          l(
            'manipuler l’IA pour lui faire ignorer ses consignes ou produire du contenu illégal ;',
            'contourner les protections, la limite quotidienne ou les contrôles du service ;',
            'automatiser l’usage du site ou le surcharger ;',
            'utiliser le compte d’une autre personne.',
          ),
        ],
      },
      {
        id: 'en-l-etat',
        titre: 'Service fourni en l’état',
        blocs: [
          p(
            'Le site est un projet pédagogique. Il est fourni tel quel, sans garantie de disponibilité, de conservation des parties ni d’exactitude des contenus générés. Il peut être modifié ou arrêté à tout moment.',
          ),
        ],
      },
      {
        id: 'blocage',
        titre: 'Blocage d’un compte',
        blocs: [
          p(
            'Nous pouvons limiter ou bloquer un compte en cas d’abus, notamment après plusieurs demandes refusées par nos protections.',
          ),
        ],
      },
    ],
  },
  {
    id: 'transparence-ia',
    titre: 'Transparence sur l’intelligence artificielle',
    introduction:
      'Conformément à l’article 50 du règlement européen sur l’intelligence artificielle, nous vous indiquons que vous interagissez avec un système d’IA.',
    sousSections: [
      {
        id: 'contenu-genere',
        titre: 'Ce qui est généré par l’IA',
        blocs: [
          p(
            'Les thèmes, les textes de mise en scène des énigmes, les indices et les réponses du guide sont générés par un modèle de langage. Le guide n’est pas une personne.',
          ),
          p(
            'Le code du jeu, lui, fabrique chaque énigme et sa solution : l’IA ne fait que les mettre en scène.',
          ),
        ],
      },
      {
        id: 'verification',
        titre: 'Vérification et limites',
        blocs: [
          p(
            'Le code vérifie la forme des réponses de l’IA avant de les afficher. Une erreur ou un texte inattendu reste possible : ne vous fiez pas à l’IA pour des informations factuelles.',
          ),
        ],
      },
      {
        id: 'donnees-personnelles',
        titre: 'Ne saisissez pas de données personnelles',
        blocs: [
          p(
            'Les champs « idée de thème » et « message au guide » sont envoyés à un fournisseur d’IA. N’y écrivez ni nom, ni adresse, ni e-mail, ni aucune information vous concernant ou concernant un tiers.',
          ),
        ],
      },
    ],
  },
]

export const lienTransparenceIA = '/mentions-legales#transparence-ia'
