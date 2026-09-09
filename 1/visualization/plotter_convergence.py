import matplotlib.pyplot as plt

from visualization.interface import Plotter
from shared.fitness_fn_args import FitnessFnArgs


class PlotterConvergence(Plotter[FitnessFnArgs]):
    def plot(self, snapshots):
        generations_idxs = [snap.generation_idx for snap in snapshots]
        best_results = [snap.generation_best_result[1] for snap in snapshots]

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
