<script setup lang="ts">
import { RouterLink } from 'vue-router'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { progression } from '@/data/produit'

// Textes à valider : les réponses sur les données et le quota engagent le projet.
const questions = [
  {
    question: 'Que fait exactement l’IA ?',
    reponse: `Elle habille l’énigme : titre, texte d’ambiance, noms, ${progression.indicesParEnigme} indices et texte de victoire. Le code fabrique le mécanisme et sa solution, et c’est lui qui vérifie ta réponse. L’IA ne décide jamais si tu as réussi.`,
  },
  {
    question: 'Les textes de l’IA sont-ils fiables ?',
    reponse:
      'Ils sont générés : ils peuvent être parfois imprécis, et aucun résultat n’est garanti. En revanche, chaque énigme a toujours une solution, puisque c’est le code qui la fabrique.',
  },
  {
    question: 'Quelles données collectez-vous ?',
    reponse:
      'Ton pseudo, ton e-mail, ton mot de passe (conservé haché, jamais en clair) et ta progression. Les textes sont générés par un fournisseur d’IA qui ne conserve pas les données.',
  },
  {
    question: 'Pourquoi du gore ?',
    reponse:
      'Le Manoir Valcourt est un jeu dark fantasy à l’ambiance sanglante, réservé aux adultes (18+). Les descriptions peuvent être explicites.',
  },
  {
    question: 'Comment fonctionne le quota ?',
    reponse:
      'Chaque offre fixe un nombre d’énigmes que tu peux jouer par période de 24 heures. Les offres sont encore à définir.',
  },
  {
    question: 'Et la suite ?',
    reponse:
      'Des évolutions, comme l’exploration d’un manoir en 2D et des combats, sont envisagées pour plus tard. Elles ne font pas partie de la version actuelle et rien n’est promis.',
  },
]
</script>

<template>
  <section id="faq" aria-labelledby="titre-faq" class="scroll-mt-16 border-t border-border">
    <div class="mx-auto max-w-3xl px-4 py-20">
      <h2 id="titre-faq" class="text-center text-3xl font-semibold sm:text-4xl">
        Questions fréquentes
      </h2>

      <!-- Accordéon shadcn (reka-ui) : flèches, Entrée et Espace gérés pour nous. -->
      <Accordion
        type="single"
        collapsible
        class="mt-10 rounded-lg border border-border bg-card px-5"
      >
        <AccordionItem
          v-for="(item, index) in questions"
          :key="item.question"
          :value="`question-${index}`"
        >
          <AccordionTrigger class="items-center text-lg">{{ item.question }}</AccordionTrigger>
          <AccordionContent class="text-base text-muted-foreground">
            {{ item.reponse }}
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <p class="mt-6 text-center text-sm text-muted-foreground">
        Plus de détails dans les
        <RouterLink to="/mentions-legales" class="underline hover:text-foreground">
          mentions légales
        </RouterLink>
        .
      </p>
    </div>
  </section>
</template>
