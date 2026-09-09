from typing import Callable, Tuple, List

from visualization.interface import Plotter
from visualization.plotter_2d import Plotter2d
from shared.snapshot import Snapshot


class MultiVariablePlotter2d(Plotter[List[float]]):
    """
    Адаптер для отображения среза многомерной функции.
    Фиксирует все координаты, кроме выбранной,
    и строит график через одномерный Plotter2d.
    """

    def __init__(self,
                 fitness: Callable[[List[float]], float],
                 borders: List[Tuple[float, float]],
                 variables_count: int,
                 variable_idx: int,
                 variables_fixed_values: List[float]):
        self.fitness = fitness
        self.borders = borders
        self.variable_idx = variable_idx
        self.variables_fixed_values = variables_fixed_values or [
            0.0] * variables_count

    def plot(self, snapshots):
        def fitness_1d(x: float) -> float:
            args = self.variables_fixed_values.copy()
            args[self.variable_idx] = x
            return self.fitness(args)

        adapted_snapshots = [
            Snapshot[float](
                generation_idx=snap.generation_idx,
                generation_best_result=(
                    snap.generation_best_result[0][self.variable_idx], snap.generation_best_result[1]),
                variables=[variables[self.variable_idx]
                           for variables in snap.variables],
                results=snap.results
            )
            for snap in snapshots
        ]

        plotter2d = Plotter2d(
            fitness_1d,
            self.borders[self.variable_idx],
            getCaption=lambda i, _: f'Лучший результат {snapshots[i].generation_best_result[1]} {snapshots[i].generation_best_result[0]}')
        plotter2d.plot(adapted_snapshots)
