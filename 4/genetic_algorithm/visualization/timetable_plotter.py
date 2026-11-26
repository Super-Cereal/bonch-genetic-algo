from typing import List

import math
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle

from resolvers.timetabling.timetabling import (
    TimetablingProblem, CLASS_TYPE_SHORT, LECTURE, SEMINAR, LAB)
from shared.dataclasses import Snapshot
from visualization.interface import Plotter


CLASS_COLORS = {LECTURE: "#9ec5fe", SEMINAR: "#a3cfbb", LAB: "#ffda6a"}
CLASH_COLOR = "#f1aeb5"


class TimetablePlotter(Plotter):
    """Отображает решение задачи составления расписания.

    Первый график — сходимость штрафа лучшего расписания (symlog-шкала),
    второй — сетки «день × пара» для каждой группы по лучшей особи.
    """

    def __init__(self, problem: TimetablingProblem):
        self.problem = problem

    def plot(self, snapshots: List[Snapshot]):
        if not snapshots:
            return
        self._plot_convergence(snapshots)
        self._plot_timetables(snapshots[-1].best_individual.chromosome)
        plt.show()

    def _plot_convergence(self, snapshots: List[Snapshot]):
        generations = [s.generation_idx for s in snapshots]
        penalties = [-s.best_individual.fitness for s in snapshots]

        _, ax = plt.subplots(figsize=(10, 6))
        ax.plot(generations, penalties, marker='o', linestyle='-', color='b')
        # symlog: штраф падает на порядки и может стать ровно 0
        ax.set_yscale('symlog', linthresh=1)
        ax.set_xlabel('Поколение')
        ax.set_ylabel('Штраф лучшего расписания')
        ax.set_title('Сходимость генетического алгоритма (расписание)')
        ax.grid(True, which='both')
        plt.tight_layout()

    def _plot_timetables(self, chromosome):
        problem = self.problem
        slots, rooms = problem.decode(chromosome)
        groups_count = len(problem.groups)

        cols = 3
        rows = math.ceil(groups_count / cols)
        fig, axes = plt.subplots(rows, cols, figsize=(6 * cols, 4.5 * rows))
        axes = axes.flatten() if rows * cols > 1 else [axes]

        for g_idx, group in enumerate(problem.groups):
            ax = axes[g_idx]
            cells: dict = {}
            for c_idx, cls in enumerate(problem.classes):
                if g_idx in cls.groups:
                    cells.setdefault(int(slots[c_idx]), []).append(c_idx)

            for slot, class_idxs in cells.items():
                day, pair = divmod(slot, problem.slots_per_day)
                clash = len(class_idxs) > 1
                cls = problem.classes[class_idxs[0]]
                color = CLASH_COLOR if clash else CLASS_COLORS[cls.class_type]
                ax.add_patch(Rectangle((day, pair), 1, 1, facecolor=color,
                                       edgecolor='gray'))
                text = "\n".join(
                    f"{problem.classes[i].subject} ({CLASS_TYPE_SHORT[problem.classes[i].class_type]})"
                    f"\nауд. {problem.rooms[rooms[i]].name}"
                    for i in class_idxs)
                ax.text(day + 0.5, pair + 0.5, text, ha='center', va='center', fontsize=6)

            ax.set_xlim(0, problem.days_count)
            ax.set_ylim(problem.slots_per_day, 0)
            ax.set_xticks([d + 0.5 for d in range(problem.days_count)])
            ax.set_xticklabels(problem.days)
            ax.set_yticks([p + 0.5 for p in range(problem.slots_per_day)])
            ax.set_yticklabels(problem.slot_times)
            ax.set_xticks(range(problem.days_count + 1), minor=True)
            ax.set_yticks(range(problem.slots_per_day + 1), minor=True)
            ax.grid(True, which='minor', color='lightgray')
            ax.tick_params(which='minor', length=0)
            ax.set_title(f'{group.name} ({group.size} чел.)')

        for j in range(groups_count, len(axes)):
            axes[j].axis('off')

        fig.suptitle('Расписание групп (лучшее решение)')
        plt.tight_layout()
