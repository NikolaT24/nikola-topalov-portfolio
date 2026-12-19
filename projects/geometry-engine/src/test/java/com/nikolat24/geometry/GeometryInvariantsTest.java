package com.nikolat24.geometry;

import static org.junit.jupiter.api.Assertions.*;

import com.nikolat24.geometry.algorithms.GeometryAlgorithms;
import com.nikolat24.geometry.io.GeometryParser;
import com.nikolat24.geometry.model.Circle;
import com.nikolat24.geometry.model.Line2D;
import com.nikolat24.geometry.model.Point2D;
import com.nikolat24.geometry.model.Polygon;
import com.nikolat24.geometry.model.Segment2D;
import com.nikolat24.geometry.model.Triangle;
import com.nikolat24.geometry.model.Vector2D;
import com.nikolat24.geometry.util.GeometryException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class GeometryInvariantsTest {
  private static final Point2D ORIGIN = new Point2D(0, 0);

  @Test
  void everyHullEdgeKeepsTheEntireCloudOnItsLeftOrOnTheEdge() {
    Random random = new Random(2026);
    for (int trial = 0; trial < 100; trial++) {
      List<Point2D> cloud = new ArrayList<>();
      for (int i = 0; i < 30; i++) {
        cloud.add(new Point2D(random.nextInt(21) - 10, random.nextInt(21) - 10));
      }
      List<Point2D> hull = GeometryAlgorithms.convexHull(cloud);
      assertTrue(hull.size() >= 3);
      assertTrue(cloud.containsAll(hull));
      for (int i = 0; i < hull.size(); i++) {
        Point2D a = hull.get(i);
        Vector2D edge = a.vectorTo(hull.get((i + 1) % hull.size()));
        assertTrue(edge.cross(a.vectorTo(hull.get((i + 2) % hull.size()))) > 0);
        for (Point2D p : cloud) assertTrue(edge.cross(a.vectorTo(p)) >= 0);
      }
      Collections.shuffle(cloud, random);
      assertEquals(hull, GeometryAlgorithms.convexHull(cloud));
      assertEquals(hull, GeometryAlgorithms.convexHull(hull));
    }
  }

  @Test
  void polygonCopiesItsVerticesAndPreservesTheAreaOfAConcaveRing() {
    List<Point2D> ring = new ArrayList<>(GeometryParser.points("0,0;3,0;3,1;1,1;1,3;0,3"));
    Polygon polygon = new Polygon(ring);
    ring.clear();
    assertEquals(5, polygon.area());
    assertEquals(new Point2D(1.1, 1.1), polygon.centroid());
    assertThrows(UnsupportedOperationException.class, () -> polygon.vertices().clear());
  }

  @Test
  void uniqueIntersectionDoesNotDependOnArgumentOrder() {
    Line2D diagonal = Line2D.through(ORIGIN, new Point2D(3, 3));
    Line2D other = Line2D.through(new Point2D(0, 4), new Point2D(4, 0));
    Point2D point = GeometryAlgorithms.intersection(diagonal, other).orElseThrow();
    assertEquals(0, point.distanceTo(new Point2D(2, 2)), 1e-12);
    assertEquals(
        0, point.distanceTo(GeometryAlgorithms.intersection(other, diagonal).orElseThrow()), 1e-12);
    assertTrue(GeometryAlgorithms.intersection(diagonal, diagonal).isEmpty());
    Line2D parallel = Line2D.through(new Point2D(0, 1), new Point2D(3, 4));
    assertTrue(GeometryAlgorithms.intersection(diagonal, parallel).isEmpty());

    // x = y intersects x = 1 at (1, 1), however far away its anchor lies.
    Point2D base = new Point2D(1, 0);
    Line2D vertical = new Line2D(base, new Vector2D(0, 1));
    for (double offset : new double[] {0, 1e16, -1e300}) {
      Line2D shifted = new Line2D(new Point2D(offset, offset), new Vector2D(1, 1));
      Point2D expected = new Point2D(1, 1);
      assertEquals(expected, GeometryAlgorithms.intersection(shifted, vertical).orElseThrow());
      assertEquals(expected, GeometryAlgorithms.intersection(vertical, shifted).orElseThrow());
      assertEquals(new Point2D(0.5, 0.5), shifted.projection(base));
      assertEquals(Math.sqrt(0.5), shifted.distanceTo(base), 1e-15);
    }

    // Subtracting these endpoints in binary double would round both components
    // to the same value and put the line through (0, 0) instead of (0, 1).
    Point2D far = new Point2D(1e18, 1e18);
    Point2D near = new Point2D(1, 2);
    Line2D forward = Line2D.through(far, near);
    Line2D reverse = Line2D.through(near, far);
    Line2D axis = new Line2D(ORIGIN, new Vector2D(0, 1));
    for (Line2D line : List.of(forward, reverse)) {
      assertEquals(0.0, line.distanceTo(far));
      assertEquals(0.0, line.distanceTo(near));
      assertEquals(near, line.projection(near));
      assertEquals(new Point2D(0, 1), line.intersection(axis).orElseThrow());
    }
    assertEquals(near, forward.at(1));
    assertEquals(far, reverse.at(1));
    assertEquals(diagonal, new Line2D(ORIGIN, new Vector2D(3, 3)));
  }

  @Test
  void normalizingTheZeroVectorAndExtendingAPointAreUndefined() {
    Segment2D segment = new Segment2D(ORIGIN, ORIGIN);
    assertEquals(0, segment.length());
    assertThrows(GeometryException.class, segment::line);
    assertThrows(GeometryException.class, () -> new Vector2D(0, 0).normalize());
    assertThrows(
        GeometryException.class, () -> GeometryAlgorithms.circleFromDiameter(ORIGIN, ORIGIN));
  }

  @Test
  void radiusToleranceFollowsTheScaleOfTheCircle() {
    for (double r : new double[] {1e-20, 1, 1e20}) {
      Circle circle = new Circle(ORIGIN, r);
      assertTrue(circle.contains(new Point2D(0, r)));
      assertTrue(circle.contains(ORIGIN));
      assertFalse(circle.contains(new Point2D(2 * r, 0)));
    }
  }

  @Test
  void finiteResultsSurviveOverflowingIntermediateValues() {
    Point2D high = new Point2D(Double.MAX_VALUE, 0);
    assertEquals(high, high.midpoint(high));
    Line2D line = new Line2D(high, new Vector2D(-Double.MAX_VALUE, 0));
    assertEquals(new Point2D(-Double.MAX_VALUE, 0), line.at(2));
    Circle circle = GeometryAlgorithms.circleFromDiameter(high, new Point2D(-Double.MAX_VALUE, 0));
    assertEquals(ORIGIN, circle.center());
    assertEquals(Double.MAX_VALUE, circle.radius());
    Triangle triangle = new Triangle(new Point2D(1e308, 0), new Point2D(1e308, 1), ORIGIN);
    assertEquals(2.0 / 3, triangle.centroid().x() / 1e308, 1e-15);
  }

  @ParameterizedTest
  @ValueSource(strings = {"1,2,", "1,,2", "1,2)", "(1,2", "1,NaN", "1e700,2", "1F,2", "0x1p0,2"})
  void malformedCoordinatesAreRejected(String text) {
    assertThrows(GeometryException.class, () -> GeometryParser.point(text));
  }
}
