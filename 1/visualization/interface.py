from abc import ABC, abstractmethod
from typing import List, Generic

from shared.snapshot import Snapshot
from shared.fitness_fn_args import FitnessFnArgs


class Plotter(ABC, Generic[FitnessFnArgs]):
    """Отвечает за отображение снимков приспособленности популяции на фоне функции."""

    @abstractmethod
    def plot(self, snapshots: List[Snapshot[FitnessFnArgs]]):
        """Рисует график."""
