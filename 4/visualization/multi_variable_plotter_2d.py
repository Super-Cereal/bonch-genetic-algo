from typing import Callable, Tuple, List

from resolvers.binary_decoders.multi_variable_binary_decoder import MultiVariableBinaryDecoder
from visualization.interface import Plotter
from visualization.plotter_2d import Plotter2d
from shared.dataclasses import Snapshot
from shared.types import TChromosome


class MultiVariablePlotter2d(Plotter):
    """
    Адаптер для отображения среза многомерной функции.
    Фиксирует все координаты, кроме выбранной,
    и строит график через одномерный Plotter2d.
    """

    def __init__(self,
                 fitness: Callable[[List[float]], float],
                 decoder: MultiVariableBinaryDecoder,
                 borders: List[Tuple[float, float]],
                 variable_idx: int,
                 variables_fixed_values: List[float] | None = None):
        self.fitness = fitness
        self.decoder = decoder
        self.borders = borders
        self.variable_idx = variable_idx
        self.variables_fixed_values = variables_fixed_values or \
            [0.0] * len(borders)

    def plot(self, snapshots: List[Snapshot]):
        def decode_1d(chromosome: TChromosome) -> float:
            return float(self.decoder.decode(chromosome)[self.variable_idx])

        def fitness_1d(x: float) -> float:
            args = self.variables_fixed_values.copy()
            args[self.variable_idx] = x
            return self.fitness(args)

        plotter2d = Plotter2d(
            fitness_1d,
            self.borders[self.variable_idx],
            decode=decode_1d,
            getCaption=lambda _, snap: f'Лучший результат {snap.best_individual.fitness} \
                {self.decoder.decode(snap.best_individual.chromosome)}')
        plotter2d.plot(snapshots)
