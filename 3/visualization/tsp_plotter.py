from typing import List

import math
import matplotlib.pyplot as plt

from resolvers.tsp.tsp import City, total_distance
from shared.dataclasses import Snapshot
from visualization.interface import Plotter


class TspPlotter(Plotter):
    """Отображает решение задачи комивояжера.

    Строит сетку снимков (не более 6, равномерно отобранных из всех
    поколений): точки городов и лучший маршрут на момент этого поколения.
    Отдельным графиком — сходимость по всем поколениям.
    """

    def __init__(self, cities: List[City]):
        self.cities = cities

    def _draw(self, ax, route: List[int]):
        xs = [c[0] for c in self.cities]
        ys = [c[1] for c in self.cities]

        # все города — точки, маршрутные города пронумерованы
        ax.scatter(xs, ys, color='black', s=25, zorder=3)
        ax.scatter([self.cities[i][0] for i in route],
                   [self.cities[i][1] for i in route],
                   color='red', s=40, zorder=4)

        # замкнутый маршрут (возврат в первый город)
        loop = route + [route[0]]
        ax.plot([self.cities[i][0] for i in loop],
                [self.cities[i][1] for i in loop],
                color='red', linewidth=1.5, zorder=2)

        for idx, city_idx in enumerate(route):
            x, y = self.cities[city_idx]
            ax.annotate(str(idx), (x, y), textcoords='offset points',
                        xytext=(4, 4), fontsize=7, color='darkred')

        ax.set_xlim(min(xs) - 5, max(xs) + 5)
        ax.set_ylim(min(ys) - 5, max(ys) + 5)
        ax.set_aspect('equal')
        ax.grid(True)

    def plot(self, snapshots: List[Snapshot]):
        if not snapshots:
            return

        # В сетку помещается не более 6 снимков: если снапшотов больше,
        # берём равномерно распределённые (включая первый и последний)
        max_plots = 6
        if len(snapshots) > max_plots:
            step = (len(snapshots) - 1) / (max_plots - 1)
            idxs = [int(round(i * step)) for i in range(max_plots)]
        else:
            idxs = list(range(len(snapshots)))
        selected = [snapshots[i] for i in idxs]

        cols = 3
        rows = math.ceil(len(selected) / cols)
        _, axes = plt.subplots(rows, cols, figsize=(5 * cols, 4.5 * rows))
        axes = axes.flatten() if rows * cols > 1 else [axes]

        for i, snap in enumerate(selected):
            ax = axes[i]
            best_route = snap.best_individual.chromosome
            length = total_distance(best_route, self.cities)
            self._draw(ax, best_route)
            ax.set_title(
                f'Поколение {snap.generation_idx}\nДлина: {length:.2f}')

        for j in range(len(selected), len(axes)):
            axes[j].axis('off')

        plt.suptitle('Эволюция лучшего маршрута')
        plt.tight_layout()
        plt.show()

        # сходимость: длина лучшего маршрута по поколениям
        # generations = [s.generation_idx for s in snapshots]
        # lengths = [total_distance(s.best_individual.chromosome, self.cities)
        #            for s in snapshots]
        # fig, ax = plt.subplots(figsize=(10, 6))
        # ax.plot(generations, lengths, marker='o', linestyle='-', color='b')
        # ax.set_xlabel('Поколение')
        # ax.set_ylabel('Длина лучшего маршрута')
        # ax.set_title('Сходимость генетического алгоритма (комивояжер)')
        # ax.grid(True)
        # plt.tight_layout()
        # plt.show()
