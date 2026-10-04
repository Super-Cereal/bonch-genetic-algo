from core.interface import MigrationStrategy
from shared.dataclasses import Snapshot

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
        incoming = [snapshots[-1].population[idx] for idx in outgoing_idxs[-1]]

        for snapshot, outgoing_idx in zip(snapshots, outgoing_idxs):
            new_population = snapshot.population[:]

            for idx, migrant in zip(outgoing_idx, incoming):
                new_population[idx] = migrant

            new_snapshots.append(Snapshot(
                snapshot.generation_idx,
                snapshot.best_individual,
                new_population,
                snapshot.avg_fitness,
                snapshot.stagnant_gens))

            incoming = [snapshot.population[idx] for idx in outgoing_idx]

        return new_snapshots
