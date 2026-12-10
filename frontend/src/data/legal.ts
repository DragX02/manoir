export const editeur = {
  nom: 'Adrien et Johan',
  contact: 'contact@olbrechts.cloud',
  dateMiseAJour: '10 décembre 2026',
}

export type Bloc = { type: 'paragraphe'; texte: string } | { type: 'liste'; elements: string[] }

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
    titre: 'Qui édite ce site',
    introduction: `Le Manoir Valcourt est un projet d’étudiants de l’IFOSUP Wavre (cours 5IDEV), gratuit et sans activité commerciale. Il est édité par ${editeur.nom}.`,
    sousSections: [
      {
        id: 'editeur',
        titre: 'Nous écrire',
        blocs: [
          p(`Pour nous écrire : ${editeur.contact}.`),
          p('Le manoir, ses personnages et ses comptes de démonstration sont fictifs.'),
        ],
      },
    ],
  },
  {
    id: 'confidentialite',
    titre: 'Vos données',
    introduction: `Les responsables de vos données sont ${editeur.nom}. Voici ce que nous gardons, pourquoi, sur quelle base, combien de temps et qui les reçoit.`,
    sousSections: [
      {
        id: 'traitements',
        titre: 'Ce que nous gardons',
        blocs: [
          l(
            'Pour votre compte, nous gardons votre pseudo, votre e-mail et votre mot de passe haché, parce que vous nous demandez ce service ; nous les gardons tant que le compte existe, sur notre serveur en Belgique.',
            'Pour vos parties, nous gardons votre thème, votre progression, vos points et vos personnages du donjon, parce que vous nous demandez ce service ; ils sont effacés avec votre compte. L’inventaire, la campagne et les étages d’un personnage sont gardés par notre service des agents du donjon, sous un code qui ne contient ni votre nom ni votre e-mail ; ils sont effacés quand vous supprimez le personnage ou votre compte.',
            'Pour générer le jeu, nous envoyons votre idée de thème, vos questions au guide, le thème du donjon, ainsi que le nom, la classe et l’origine de votre héros à OpenRouter (États-Unis), qui les transmet au fournisseur du modèle DeepSeek, parce que vous nous demandez ce service. Nous n’envoyons jamais votre e-mail ni votre pseudo de compte. Nous n’enregistrons pas vos questions au guide. Votre idée de thème est effacée avec votre compte ; le thème généré reste dans le catalogue du jeu.',
            'Pour suivre le coût de l’IA et la limite de générations par jour de votre palier, nous gardons la date, le modèle, le nombre de jetons et le coût de chaque appel, au titre de notre intérêt légitime ; nous les gardons 12 mois, sans le texte échangé, et le lien avec votre compte disparaît quand vous le supprimez. Personne d’autre ne les reçoit.',
            'Pour protéger le jeu contre les abus, nous gardons les 500 premiers caractères d’un texte refusé par nos protections et la raison du refus, au titre de notre intérêt légitime ; nous les gardons 90 jours. Personne d’autre ne les reçoit.',
            'Pour vérifier votre e-mail ou changer votre mot de passe, nous envoyons votre adresse à Resend (États-Unis), parce que vous nous demandez ce service ; le lien envoyé ne sert qu’une fois.',
          ),
          p(
            'Cloudflare (États-Unis) relaie le trafic entre votre navigateur et notre serveur. Les envois vers OpenRouter, Resend et Cloudflare sont encadrés par les clauses contractuelles types de la Commission européenne.',
          ),
          p(
            'Nous demandons aux fournisseurs d’IA de ne pas conserver ni réutiliser les données, mais nous ne contrôlons pas leurs serveurs : n’écrivez aucune donnée personnelle ni sensible dans l’idée de thème ou au guide.',
          ),
        ],
      },
      {
        id: 'cookies',
        titre: 'Cookies',
        blocs: [
          p(
            'Le site dépose deux cookies, tous deux nécessaires : sessionid vous garde connecté, csrftoken empêche un autre site d’agir à votre place. Rien d’autre : pas de mesure d’audience, pas de publicité. C’est pourquoi il n’y a pas de bannière.',
          ),
        ],
      },
      {
        id: 'droits',
        titre: 'Vos droits',
        blocs: [
          p(
            'Vous pouvez voir vos données, les corriger, les effacer et les emporter. Le bouton « Supprimer mon compte » est sur la page « Mon compte ».',
          ),
          p(`Pour le reste, écrivez à ${editeur.contact}. Nous répondons dans le mois.`),
          p(
            'Vous pouvez porter plainte auprès de l’Autorité de protection des données (APD), rue de la Presse 35, 1000 Bruxelles, sur autoriteprotectiondonnees.be.',
          ),
        ],
      },
    ],
  },
  {
    id: 'transparence-ia',
    titre: 'Intelligence artificielle',
    introduction:
      'Le modèle DeepSeek, appelé par OpenRouter, écrit les thèmes, la mise en scène des énigmes, les indices et les réponses du guide, ainsi que l’ambiance, la quête, l’histoire, les monstres et les objets du donjon. Le code du jeu fabrique chaque énigme et sa solution, la carte du donjon et les règles du butin.',
    sousSections: [
      {
        id: 'contenu-genere',
        titre: 'Quand vous parlez à une IA',
        blocs: [
          p(
            'Le guide n’est pas une personne. La phrase « Vous parlez à une IA » est affichée au-dessus de son champ, avant votre premier message. Ses réponses peuvent contenir des erreurs.',
          ),
        ],
      },
      {
        id: 'marquage',
        titre: 'Marquage des textes générés',
        blocs: [
          p(
            'Nos textes générés ne portent pas de marquage lisible par une machine : nous n’en avons trouvé aucun chez OpenRouter ni chez DeepSeek. Ils sont signalés à l’écran par la mention « Contenu généré par une IA ».',
          ),
        ],
      },
    ],
  },
]

export const lienTransparenceIA = '/mentions-legales#transparence-ia'
