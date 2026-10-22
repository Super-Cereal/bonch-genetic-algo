from core.interface import MigrationStrategy
from shared.dataclasses import Population, Snapshot

import random


class RingMigration(MigrationStrategy):

    def __init__(self, migration_rate: float):
        self.migration_rate = migration_rate

    def migration(self, snapshots):
        k = max(1, int(len(snapshots[0].population) * self.migration_rate))

        outgoing_idxs = [
            random.sample(range(len(snapshot.population)), k)
            for snapshot in snapshots
        ]

        new_snapshots = []
        last_population = snapshots[-1].population
        incoming_chromosomes = last_population.chromosomes[outgoing_idxs[-1]]
        incoming_fitnesses = last_population.fitnesses[outgoing_idxs[-1]]

        for snapshot, outgoing_idx in zip(snapshots, outgoing_idxs):
            chromosomes = snapshot.population.chromosomes.copy()
            fitnesses = snapshot.population.fitnesses.copy()
            chromosomes[outgoing_idx] = incoming_chromosomes
            fitnesses[outgoing_idx] = incoming_fitnesses

            new_snapshots.append(Snapshot(
                snapshot.generation_idx,
                snapshot.stagnant_gens,
                snapshot.best_individual,
                Population(chromosomes, fitnesses)))

            incoming_chromosomes = snapshot.population.chromosomes[outgoing_idx]
            incoming_fitnesses = snapshot.population.fitnesses[outgoing_idx]

        return new_snapshots
