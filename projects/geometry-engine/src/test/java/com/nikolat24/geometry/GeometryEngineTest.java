package com.nikolat24.geometry;

import static org.junit.jupiter.api.Assertions.*;

import com.nikolat24.geometry.engine.GeometryEngine;
import com.nikolat24.geometry.model.Point2D;
import com.nikolat24.geometry.model.Triangle;
import com.nikolat24.geometry.util.Epsilon;
import com.nikolat24.geometry.util.GeometryException;
import org.junit.jupiter.api.Test;

class GeometryEngineTest {
  @Test
  void distanceWorks() {
    GeometryEngine engine = new GeometryEngine();
    assertEquals(5.0, engine.distance(new Point2D(0, 0), new Point2D(3, 4)), 1e-9);
  }

  @Test
  void rightTriangleAreaScalesQuadraticallyAndAnglesStayFixed() {
    GeometryEngine engine = new GeometryEngine();
    assertEquals(
        6.0, engine.triangleArea(new Point2D(0, 0), new Point2D(4, 0), new Point2D(0, 3)), 1e-9);
    Point2D origin = new Point2D(0, 0);
    for (double side : new double[] {0.0001, 1, 2048, 1e100}) {
      Point2D x = new Point2D(side, 0), y = new Point2D(0, side);
      Triangle triangle = new Triangle(origin, x, y);
      assertEquals(side * side / 2, triangle.area());
      assertTrue(triangle.isRight());
      assertTrue(new Triangle(x, origin, y).isRight());
      assertTrue(new Triangle(x, y, origin).isRight());
      assertFalse(new Triangle(origin, x, new Point2D(side * 0.01, side)).isRight());
    }
  }

  @Test
  void triangleAreaIsPositiveForReversedVertices() {
    GeometryEngine engine = new GeometryEngine();
    assertEquals(
        6.0, engine.triangleArea(new Point2D(0, 0), new Point2D(0, 3), new Point2D(4, 0)), 1e-9);
  }

  @Test
  void triangleRejectsCollinearAndRepeatedVertices() {
    GeometryEngine engine = new GeometryEngine();
    Point2D a = new Point2D(0, 0);
    Point2D b = new Point2D(1, 0);
    assertThrows(GeometryException.class, () -> engine.triangleArea(a, b, new Point2D(2, 0)));
    assertThrows(GeometryException.class, () -> engine.triangleArea(a, b, b));
  }

  @Test
  void triangleKeepsTheSignedDoubleAreaTolerance() {
    GeometryEngine engine = new GeometryEngine();
    Point2D a = new Point2D(0, 0);
    Point2D b = new Point2D(1, 0);
    Point2D atThreshold = new Point2D(0, -Epsilon.DEFAULT);
    Point2D aboveThreshold = new Point2D(0, 2 * Epsilon.DEFAULT);
    assertThrows(GeometryException.class, () -> engine.triangleArea(a, b, atThreshold));
    assertEquals(Epsilon.DEFAULT, engine.triangleArea(a, b, aboveThreshold), 1e-18);
  }
}
