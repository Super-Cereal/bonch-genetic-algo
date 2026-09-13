import random
from typing import List, Tuple

from shared.types import TChromosome

Coordinate = float
City = Tuple[Coordinate, Coordinate]


def generate_cities(count: int, border: float) -> List[City]:
    """Генерирует случайные координаты городов в квадрате [0, border]x[0, border]."""
    cities: List[City] = []
    for _ in range(count):
        x = random.uniform(0.0, border)
        y = random.uniform(0.0, border)
        cities.append((x, y))
    return cities


def generate_1line_cities(count: int) -> List[City]:
    """Генерирует координаты городов на 1 линии."""
    cities: List[City] = []
    for i in range(count):
        x = i
        y = 0
        cities.append((x, y))
    return cities


def total_distance(route: TChromosome, cities: List[City]) -> float:
    """Считает длину замкнутого маршрута."""
    n = len(route)
    if n < 2:
        return 0.0

    distance = 0.0
    for i in range(n):
        x1, y1 = cities[route[i]]
        x2, y2 = cities[route[(i + 1) % n]]
        distance += ((x1 - x2) ** 2 + (y1 - y2) ** 2) ** 0.5

    return distance
