from abc import ABC, abstractmethod
from typing import List

from genetic_algorithms.interface import Snapshot


class Plotter(ABC):
    """Отвечает за отображение снимков приспособленности популяции на фоне функции."""

    @abstractmethod
    def plot(self, snapshots: List[Snapshot]):
        """Рисует график."""
