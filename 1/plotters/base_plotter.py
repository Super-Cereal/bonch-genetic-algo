import numpy as np
import matplotlib.pyplot as plt

from typing import Callable, Tuple

from plotters.interface import Plotter


class BasePlotter(Plotter):
    def __init__(self, fitness_func: Callable[[float], float], borders: Tuple[float, float]):
        self.fitness_func = fitness_func
        self.borders = borders

    def plot(self, snapshots):
        x_line = np.linspace(self.borders[0], self.borders[1], 200)
        y_line = [self.fitness_func(x) for x in x_line]

        n = len(snapshots)
        cols = 3
        rows = int(np.ceil(n / cols))
        fig, axes = plt.subplots(rows, cols, figsize=(5 * cols, 4 * rows))
        axes = axes.flatten()

        i = 0
        for i, snap in enumerate(snapshots):
            ax = axes[i]
            ax.plot(x_line, y_line, color='blue',
                    linewidth=2, label='fitness(x)')
            ax.scatter(snap.x_values, snap.y_values,
                       color='red', zorder=5, label='Точки')
            ax.set_title(f'Поколение {snap.generation}')
            ax.set_xlabel('x')
            ax.set_ylabel('y')
            ax.legend()
            ax.grid(True)

        # Скрываем лишние оси, если их больше, чем снапшотов
        for j in range(i + 1, len(axes)):
            axes[j].axis('off')

        plt.tight_layout()
        plt.show()
