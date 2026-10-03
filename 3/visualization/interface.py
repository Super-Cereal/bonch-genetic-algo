from abc import ABC, abstractmethod
from typing import List

from shared.dataclasses import Snapshot


class Plotter(ABC):
    """Отвечает за отображение снимков приспособленности популяции на фоне функции."""

    @abstractmethod
    def plot(self, snapshots: List[Snapshot]):
        """Рисует график."""
        pass
