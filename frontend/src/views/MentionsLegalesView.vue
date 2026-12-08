<script setup lang="ts">
import { RouterLink } from 'vue-router'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { editeur, sections } from '@/data/legal'
</script>

<template>
  <main class="mx-auto flex max-w-3xl flex-col gap-10 px-4 py-10">
    <header class="flex flex-col gap-3">
      <p class="text-sm text-muted-foreground">
        <RouterLink to="/" class="underline-offset-4 hover:underline">Accueil</RouterLink>
        / Mentions légales et confidentialité
      </p>
      <h1 class="text-4xl font-semibold">Mentions légales et confidentialité</h1>
      <p class="text-sm text-muted-foreground">Dernière mise à jour : {{ editeur.dateMiseAJour }}</p>
    </header>

    <Card>
      <CardHeader>
        <h2 id="sommaire" class="text-xl font-semibold">Sommaire</h2>
      </CardHeader>
      <CardContent>
        <nav aria-labelledby="sommaire">
          <ol class="list-decimal space-y-2 pl-5">
            <li v-for="section in sections" :key="section.id">
              <a
                :href="`#${section.id}`"
                class="underline underline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {{ section.titre }}
              </a>
            </li>
          </ol>
        </nav>
      </CardContent>
    </Card>

    <section
      v-for="section in sections"
      :id="section.id"
      :key="section.id"
      :aria-labelledby="`titre-${section.id}`"
      class="flex scroll-mt-6 flex-col gap-6"
    >
      <div class="flex flex-col gap-2">
        <h2 :id="`titre-${section.id}`" class="text-2xl font-semibold">{{ section.titre }}</h2>
        <p class="leading-relaxed">{{ section.introduction }}</p>
      </div>

      <div
        v-for="sousSection in section.sousSections"
        :id="sousSection.id"
        :key="sousSection.id"
        class="flex scroll-mt-6 flex-col gap-3"
      >
        <h3 class="text-lg font-semibold">{{ sousSection.titre }}</h3>
        <template v-for="(bloc, index) in sousSection.blocs" :key="index">
          <p v-if="bloc.type === 'paragraphe'" class="leading-relaxed">{{ bloc.texte }}</p>
          <ul v-else class="list-disc space-y-2 pl-5 leading-relaxed">
            <li v-for="element in bloc.elements" :key="element">{{ element }}</li>
          </ul>
        </template>
      </div>
    </section>

    <div>
      <Button as-child>
        <RouterLink to="/">Retour à l’accueil</RouterLink>
      </Button>
    </div>
  </main>
</template>
