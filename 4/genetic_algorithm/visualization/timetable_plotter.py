from typing import List

import math
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle

from resolvers.timetabling.timetabling import (
    TimetablingProblem, CLASS_TYPE_SHORT, LECTURE, SEMINAR, LAB,
    RECURRENCE_WEEKLY, RECURRENCE_ODD, RECURRENCE_EVEN, RECURRENCE_SHORT)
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
            # Слот недели -> [(встреча, повторение)]
            cells: dict = {}
            for m_idx, meeting in enumerate(problem.meetings):
                if g_idx in problem.classes[meeting.class_idx].groups:
                    week_slot = int(slots[m_idx]) % problem.slots_count
                    recurrence = problem.recurrence(m_idx, int(slots[m_idx]))
                    cells.setdefault(week_slot, []).append((m_idx, recurrence))

            for slot, entries in cells.items():
                day, pair = divmod(slot, problem.slots_per_day)
                for m_idx, recurrence in entries:
                    # Накладка, если другая встреча идёт в ту же неделю цикла
                    clash = any(other != m_idx and (
                        RECURRENCE_WEEKLY in (recurrence, other_rec) or recurrence == other_rec)
                        for other, other_rec in entries)
                    cls = problem.classes[problem.meetings[m_idx].class_idx]
                    color = CLASH_COLOR if clash else CLASS_COLORS[cls.class_type]
                    # Еженедельное — во всю ячейку, числитель — слева, знаменатель — справа
                    x, width = {RECURRENCE_WEEKLY: (day, 1.0), RECURRENCE_ODD: (day, 0.5),
                                RECURRENCE_EVEN: (day + 0.5, 0.5)}[recurrence]
                    ax.add_patch(Rectangle((x, pair), width, 1, facecolor=color, edgecolor='gray'))
                    suffix = f" {RECURRENCE_SHORT[recurrence]}" if recurrence != RECURRENCE_WEEKLY else ""
                    ax.text(x + width / 2, pair + 0.5,
                            f"{cls.subject}\n({CLASS_TYPE_SHORT[cls.class_type]}){suffix}"
                            f"\nауд. {problem.rooms[rooms[m_idx]].name}",
                            ha='center', va='center', fontsize=5.5 if width < 1 else 6)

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

        title = 'Расписание групп (лучшее решение)'
        if problem.cycle_weeks > 1:
            title += ': половина ячейки — раз в две недели (слева числитель, справа знаменатель)'
        fig.suptitle(title)
        plt.tight_layout()
