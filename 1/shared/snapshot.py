from typing import Tuple, List, Generic
from dataclasses import dataclass

from shared.fitness_fn_args import FitnessFnArgs


@dataclass
class Snapshot(Generic[FitnessFnArgs]):
    """Хранит состояние популяции в определённом поколении."""
    generation_idx: int
    generation_best_result: Tuple[FitnessFnArgs, float]
    variables: List[FitnessFnArgs]
    results: List[float]
