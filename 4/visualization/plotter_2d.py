import numpy as np
import matplotlib.pyplot as plt

from typing import Callable, List, Tuple

from visualization.interface import Plotter
from shared.dataclasses import Snapshot
from shared.types import TChromosome


class Plotter2d(Plotter):
    def __init__(
            self,
            fitness: Callable[[float], float],
            borders: Tuple[float, float],
            decode: Callable[[TChromosome], float],
            getCaption: Callable[[int, Snapshot], str] | None = None):
        self.fitness = fitness
        self.borders = borders
        self.decode = decode
        self.getCaption = getCaption or (
            lambda _, snap: f'Лучший результат {snap.best_individual.fitness} (x={decode(snap.best_individual.chromosome)})')

    def plot(self, snapshots: List[Snapshot]):
        x_line = np.linspace(self.borders[0], self.borders[1], 200)
        y_line = [self.fitness(x) for x in x_line]

        n = len(snapshots)
        cols = 3
        rows = int(np.ceil(n / cols))
        _, axes = plt.subplots(rows, cols, figsize=(5 * cols, 4 * rows))
        axes = axes.flatten()

        i = 0
        for i, snap in enumerate(snapshots):
            ax = axes[i]
            ax.plot(x_line, y_line, color='blue',
                    linewidth=2, label='fitness(x)')

            population = snap.population
            x_values = [self.decode(chromosome)
                        for chromosome in population.chromosomes]
            y_values = population.fitnesses
            ax.scatter(x_values, y_values,
                       color='red', zorder=5, label='Точки')

            ax.set_title(f'Поколение {snap.generation_idx}')
            caption = self.getCaption(i, snap)
            wrapped = '\n'.join([caption[i:i+50]
                                 for i in range(0, len(caption), 50)])
            ax.text(0.02, 0.98, wrapped, transform=ax.transAxes,
                    fontsize=9, verticalalignment='top', horizontalalignment='left',
                    bbox=dict(boxstyle='round,pad=0.3', facecolor='white', alpha=0.8))

            ax.set_xlabel('x')
            ax.set_ylabel('y')
            ax.legend()
            ax.grid(True)

        # Скрываем лишние оси, если их больше, чем снапшотов
        for j in range(i + 1, len(axes)):
            axes[j].axis('off')

        # Синхронизация пределов осей с последним графиком
        if snapshots:  # если есть хотя бы один snapshot
            # последний использованный subplot
            last_ax = axes[i]
            xlim = last_ax.get_xlim()             # пределы по X
            ylim = last_ax.get_ylim()             # пределы по Y
            for ax in axes[:i+1]:                 # применяем ко всем использованным осям
                ax.set_xlim(xlim)
                ax.set_ylim(ylim)

        plt.tight_layout()
        plt.show()
