from dataclasses import dataclass

import numpy as np

from shared.types import TChromosome, TFitnessFnResult


@dataclass
class Individual():
    """Хранит информацию об особи поколения."""
    chromosome: TChromosome
    fitness: TFitnessFnResult


@dataclass
class Population():
    """Популяция поколения в виде плотных массивов.

    chromosomes — матрица (особей, генов), fitnesses — значения функции
    приспособленности для каждой строки.
    """
    chromosomes: np.ndarray
    fitnesses: np.ndarray

    def __len__(self) -> int:
        return len(self.chromosomes)


@dataclass
class Snapshot():
    """Хранит состояние популяции в определённом поколении."""
    generation_idx: int
    stagnant_gens: int
    best_individual: Individual
    population: Population

    @property
    def avg_fitness(self) -> TFitnessFnResult:
        """Среднее значение приспособленности в поколении."""
        return float(self.population.fitnesses.mean())
