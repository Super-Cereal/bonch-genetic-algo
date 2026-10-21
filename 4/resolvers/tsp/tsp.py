import numpy as np

from shared.types import TChromosome

Cities = np.ndarray


def generate_cities(count: int, border: float) -> Cities:
    """Генерирует случайные координаты городов в квадрате [0, border]x[0, border]."""
    return np.random.uniform(0.0, border, size=(count, 2))


def generate_1line_cities(count: int) -> Cities:
    """Генерирует координаты городов на 1 линии."""
    return np.column_stack((
        np.arange(count, dtype=float),
        np.zeros(count, dtype=float)
    ))


def total_distance(route: TChromosome, cities: Cities) -> float:
    """Считает длину замкнутого маршрута."""
    route_array = np.asarray(route, dtype=np.intp)
    cities = np.asarray(cities, dtype=float)

    if route_array.size < 2:
        return 0.0

    points = cities[route_array]
    next_points = np.roll(points, -1, axis=0)

    return float(np.sqrt(((points - next_points) ** 2).sum(axis=1)).sum())
