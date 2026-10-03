from typing import List
from dataclasses import dataclass

from shared.types import TChromosome, TFitnessFnResult


@dataclass
class Individual():
    """Хранит информацию об особи поколения."""
    chromosome: TChromosome
    fitness: TFitnessFnResult


@dataclass
class Snapshot():
    """Хранит состояние популяции в определённом поколении."""
    generation_idx: int
    best_individual: Individual
    population: List[Individual]
    population_avg_fitness: TFitnessFnResult
    stagnant_gens: int
