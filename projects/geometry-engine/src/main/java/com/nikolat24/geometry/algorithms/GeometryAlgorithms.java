package com.nikolat24.geometry.algorithms;

import com.nikolat24.geometry.model.Circle;
import com.nikolat24.geometry.model.Line2D;
import com.nikolat24.geometry.model.Point2D;
import com.nikolat24.geometry.util.Epsilon;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

public final class GeometryAlgorithms {
  private GeometryAlgorithms() {}

  public static Optional<Point2D> intersection(Line2D first, Line2D second) {
    return first.intersection(second);
  }

  public static double orientation(Point2D a, Point2D b, Point2D c) {
    return a.signedDoubleArea(b, c).doubleValue();
  }

  public static boolean areCollinear(Point2D a, Point2D b, Point2D c) {
    return Epsilon.isZero(a.signedDoubleArea(b, c));
  }

  public static Circle circleFromDiameter(Point2D a, Point2D b) {
    double diameter = a.distanceTo(b);
    // Opposite endpoints near the range limit can have a representable radius only.
    double radius =
        Double.isFinite(diameter)
            ? diameter / 2
            : Math.hypot(a.x() / 2 - b.x() / 2, a.y() / 2 - b.y() / 2);
    return new Circle(a.midpoint(b), radius);
  }

  /** Andrew's monotone chain. Collinear points inside a hull edge are omitted. */
  public static List<Point2D> convexHull(List<Point2D> input) {
    List<Point2D> points =
        input.stream()
            .distinct()
            .sorted(Comparator.comparingDouble(Point2D::x).thenComparingDouble(Point2D::y))
            .toList();
    if (points.size() < 3) return points;
    List<Point2D> lower = new ArrayList<>();
    List<Point2D> upper = new ArrayList<>();
    for (int i = 0; i < points.size(); i++) {
      appendBoundaryPoint(lower, points.get(i));
      appendBoundaryPoint(upper, points.get(points.size() - 1 - i));
    }
    // Both chains contain the extreme left and right points.
    lower.remove(lower.size() - 1);
    upper.remove(upper.size() - 1);
    lower.addAll(upper);
    return List.copyOf(lower);
  }

  private static void appendBoundaryPoint(List<Point2D> chain, Point2D point) {
    while (chain.size() >= 2) {
      int last = chain.size() - 1;
      if (chain.get(last - 1).signedDoubleArea(chain.get(last), point).signum() > 0) break;
      chain.remove(last);
    }
    chain.add(point);
  }
}
