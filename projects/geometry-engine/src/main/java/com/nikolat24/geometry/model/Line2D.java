package com.nikolat24.geometry.model;

import static java.math.BigDecimal.valueOf;
import static java.math.MathContext.DECIMAL128;

import com.nikolat24.geometry.util.Epsilon;
import com.nikolat24.geometry.util.GeometryException;
import java.math.BigDecimal;
import java.util.Objects;
import java.util.Optional;

/** An immutable parametrized line. The public direction vector is rounded to doubles. */
public final class Line2D {
  private final Point2D point;
  private final Vector2D direction;
  private final Equation equation;

  public Line2D(Point2D point, Vector2D direction) {
    this(point, direction, valueOf(direction.dx()), valueOf(direction.dy()));
  }

  private Line2D(Point2D point, Vector2D direction, BigDecimal dx, BigDecimal dy) {
    this.point = Objects.requireNonNull(point, "point");
    if (dx.signum() == 0 && dy.signum() == 0)
      throw new GeometryException("Line direction cannot be zero");
    this.direction = direction;
    this.equation = Equation.through(point, dy.negate(), dx);
  }

  public Point2D point() {
    return point;
  }

  public Vector2D direction() {
    return direction;
  }

  public static Line2D through(Point2D a, Point2D b) {
    // At a distant anchor, subtracting doubles can erase the entire intercept.
    // Keep both differences in decimal before any rounding of the displacement.
    BigDecimal dx = valueOf(b.x()).subtract(valueOf(a.x()));
    BigDecimal dy = valueOf(b.y()).subtract(valueOf(a.y()));
    return new Line2D(a, new Vector2D(dx.doubleValue(), dy.doubleValue()), dx, dy);
  }

  public Point2D at(double t) {
    Epsilon.requireFinite(t, "t");
    BigDecimal parameter = valueOf(t);
    return new Point2D(
        valueOf(point.x()).add(parameter.multiply(equation.b)).doubleValue(),
        valueOf(point.y()).subtract(parameter.multiply(equation.a)).doubleValue());
  }

  public boolean isParallel(Line2D other) {
    BigDecimal det = equation.determinant(other.equation);
    BigDecimal bound =
        equation
            .normSquared()
            .multiply(other.equation.normSquared())
            .multiply(valueOf(Epsilon.DEFAULT).pow(2));
    return det.multiply(det).compareTo(bound) <= 0;
  }

  public double distanceTo(Point2D p) {
    return equation.distanceTo(p);
  }

  public Point2D projection(Point2D p) {
    Equation perpendicular = Equation.through(p, equation.b, equation.a.negate());
    return equation.solve(perpendicular);
  }

  public Optional<Point2D> intersection(Line2D other) {
    if (isParallel(other)) return Optional.empty();
    return Optional.of(equation.solve(other.equation));
  }

  @Override
  public boolean equals(Object other) {
    return other instanceof Line2D line && point.equals(line.point) && equation.equals(line.equation);
  }

  @Override
  public int hashCode() {
    return Objects.hash(point, equation);
  }

  @Override
  public String toString() {
    return "Line2D[point=" + point + ", direction=" + direction + "]";
  }

  private record Equation(BigDecimal a, BigDecimal b, BigDecimal c) {
    static Equation through(Point2D point, BigDecimal a, BigDecimal b) {
      BigDecimal c = a.multiply(valueOf(point.x())).add(b.multiply(valueOf(point.y())));
      return new Equation(a.stripTrailingZeros(), b.stripTrailingZeros(), c.stripTrailingZeros());
    }

    BigDecimal determinant(Equation other) {
      return a.multiply(other.b).subtract(b.multiply(other.a));
    }

    BigDecimal normSquared() {
      return a.multiply(a).add(b.multiply(b));
    }

    double distanceTo(Point2D p) {
      BigDecimal value = a.multiply(valueOf(p.x())).add(b.multiply(valueOf(p.y())));
      return value.subtract(c).abs().divide(normSquared().sqrt(DECIMAL128), DECIMAL128).doubleValue();
    }

    Point2D solve(Equation other) {
      BigDecimal determinant = determinant(other);
      BigDecimal x = c.multiply(other.b).subtract(b.multiply(other.c));
      BigDecimal y = a.multiply(other.c).subtract(c.multiply(other.a));
      return new Point2D(
          x.divide(determinant, DECIMAL128).doubleValue(),
          y.divide(determinant, DECIMAL128).doubleValue());
    }
  }
}
