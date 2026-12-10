<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'

import BlocAdmin from '@/components/admin/BlocAdmin.vue'
import ConsommationJoueurs from '@/components/admin/ConsommationJoueurs.vue'
import CoutsParJour from '@/components/admin/CoutsParJour.vue'
import CoutsUnitaires from '@/components/admin/CoutsUnitaires.vue'
import DemandesBloquees from '@/components/admin/DemandesBloquees.vue'
import DerniersAppels from '@/components/admin/DerniersAppels.vue'
import ErreursIA from '@/components/admin/ErreursIA.vue'
import EtatStock from '@/components/admin/EtatStock.vue'
import IndicateursIA from '@/components/admin/IndicateursIA.vue'
import RepartitionIA from '@/components/admin/RepartitionIA.vue'
import SimulationPanne from '@/components/admin/SimulationPanne.vue'
import EnteteJoueur from '@/components/compte/EnteteJoueur.vue'
import { Button } from '@/components/ui/button'
import {
  lireAppels,
  lireConsommation,
  lireCoutsParJour,
  lireDemandesBloquees,
  lireRepartition,
  lireResume,
  lireSimulation,
  lireStock,
} from '@/lib/tableauAdmin'
import { useSource } from '@/lib/useSource'

const erreursSeulement = ref(false)

const resume = useSource(lireResume)
const couts = useSource(lireCoutsParJour)
const repartition = useSource(lireRepartition)
const consommation = useSource(lireConsommation)
const appels = useSource(() => lireAppels(erreursSeulement.value))
const demandes = useSource(lireDemandesBloquees)
const stock = useSource(lireStock)
const simulation = useSource(lireSimulation)

const sources = [resume, couts, repartition, consommation, appels, demandes, stock, simulation]

const enCours = computed(() => sources.some((source) => source.enCours))

const actualiser = () => Promise.all(sources.map((source) => source.charger()))

onMounted(actualiser)
</script>

<template>
  <main class="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10">
    <EnteteJoueur />

    <div class="flex flex-wrap items-end justify-between gap-4">
      <div class="flex flex-col gap-2">
        <p class="text-sm text-muted-foreground">
          <RouterLink to="/dashboard" class="underline-offset-4 hover:underline">
            Tableau de bord
          </RouterLink>
          / Administration
        </p>
        <h1 class="text-4xl font-semibold">Administration</h1>
        <p class="text-muted-foreground">Coûts de l’IA, quotas, erreurs et modération.</p>
      </div>
      <Button variant="outline" :disabled="enCours" @click="actualiser">
        {{ enCours ? 'Actualisation…' : 'Actualiser' }}
      </Button>
    </div>

    <BlocAdmin titre="Indicateurs" :source="resume">
      <IndicateursIA v-if="resume.donnees" :resume="resume.donnees" />
    </BlocAdmin>

    <BlocAdmin
      titre="Coût par jour"
      description="14 derniers jours, heure de Bruxelles."
      :source="couts"
      :vide="couts.donnees?.every((j) => j.appels === 0) && 'Aucun appel sur la période.'"
    >
      <CoutsParJour v-if="couts.donnees" :jours="couts.donnees" />
    </BlocAdmin>

    <BlocAdmin
      titre="Répartition"
      description="30 derniers jours."
      :source="repartition"
      :vide="repartition.donnees?.usages.length === 0 && 'Aucun appel sur la période.'"
    >
      <RepartitionIA v-if="repartition.donnees" :repartition="repartition.donnees" />
    </BlocAdmin>

    <div class="grid items-start gap-8 lg:grid-cols-2">
      <BlocAdmin
        titre="Coûts unitaires"
        description="Pour calculer le prix des offres."
        :source="resume"
      >
        <CoutsUnitaires v-if="resume.donnees" :resume="resume.donnees" />
      </BlocAdmin>

      <BlocAdmin titre="Erreurs par catégorie" :source="resume">
        <ErreursIA v-if="resume.donnees" :resume="resume.donnees" />
      </BlocAdmin>
    </div>

    <BlocAdmin
      titre="Consommation par joueur"
      :description="
        consommation.donnees
          ? `Top 10 sur 24 heures, quota de ${consommation.donnees.quota} appels.`
          : 'Top 10 sur 24 heures.'
      "
      :source="consommation"
      :vide="consommation.donnees?.joueurs.length === 0 && 'Aucun joueur actif sur 24 heures.'"
    >
      <ConsommationJoueurs v-if="consommation.donnees" :consommation="consommation.donnees" />
    </BlocAdmin>

    <BlocAdmin
      titre="Derniers appels IA"
      description="Les 30 plus récents."
      :source="appels"
      :vide="
        appels.donnees?.length === 0 &&
        (erreursSeulement ? 'Aucune erreur enregistrée.' : 'Aucun appel enregistré.')
      "
    >
      <template #commandes>
        <label class="flex items-center gap-2 text-sm">
          <input
            v-model="erreursSeulement"
            type="checkbox"
            class="size-4 accent-primary"
            @change="appels.charger()"
          />
          Erreurs seulement
        </label>
      </template>
      <DerniersAppels v-if="appels.donnees" :appels="appels.donnees" />
    </BlocAdmin>

    <BlocAdmin
      titre="Demandes bloquées"
      description="Les 20 plus récentes, texte coupé à 80 caractères."
      :source="demandes"
      :vide="demandes.donnees?.length === 0 && 'Aucune demande bloquée.'"
    >
      <DemandesBloquees v-if="demandes.donnees" :demandes="demandes.donnees" />
    </BlocAdmin>

    <BlocAdmin titre="État du stock" :source="stock">
      <EtatStock v-if="stock.donnees" :stock="stock.donnees" />
    </BlocAdmin>

    <BlocAdmin
      titre="Simulation d’erreur IA"
      description="Pour la démonstration : tant qu’une panne est active, chaque génération IA échoue avec cette erreur, côté énigmes comme côté donjon."
      :source="simulation"
    >
      <SimulationPanne
        v-if="simulation.donnees"
        :simulation="simulation.donnees"
        @change="(nouvelle) => (simulation.donnees = nouvelle)"
      />
    </BlocAdmin>
  </main>
</template>
