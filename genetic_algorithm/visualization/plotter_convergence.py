import matplotlib.pyplot as plt

from typing import List

from visualization.interface import Plotter
from shared.dataclasses import Snapshot


class PlotterConvergence(Plotter):
    def plot(self, snapshots: List[Snapshot]):
        generations_idxs = [snap.generation_idx for snap in snapshots]
        best_results = [snap.best_individual.fitness for snap in snapshots]

        print(generations_idxs)
        print(best_results)

        plt.figure(figsize=(10, 6))
        plt.plot(generations_idxs, best_results,
                 marker='o', linestyle='-', color='b')
        plt.xlabel('Поколение')
        plt.ylabel('Лучшее значение приспособленности')
        plt.title('Сходимость генетического алгоритма')
        plt.grid(True)
        plt.show()
