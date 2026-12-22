# Geometry Lab

Click anywhere on the grid to see which points shape a convex hull. Geometry Lab draws the boundary and updates its area, perimeter and centroid as you add or remove points. The desktop app and command-line calculator use the same Java 17 geometry library.

[Try the browser demo](https://nikolatopalov.com/work/geometry-engine/#hull-plot) · [Explore the Java canvas](src/main/java/com/nikolat24/geometry/app/HullCanvas.java) · [Read the algorithm](src/main/java/com/nikolat24/geometry/algorithms/GeometryAlgorithms.java)

![Geometry Lab desktop canvas with eight points, six hull vertices and an area of 45 square units](docs/canvas.png)

## Open the desktop app

From the directory containing `pom.xml`, run these commands with JDK 17 or 21 and Maven 3.9. The first build downloads the build and test dependencies. The resulting JAR uses Swing and needs only Java and a graphical desktop.

```sh
mvn clean verify
java -jar target/geometry-lab-1.0.0.jar --gui
```

### Which points change the area?

Start with the eight example points. Click the middle of the grid. The new point sits inside the polygon, so the area stays at **45.00**. Now add **(9, 9)** using the coordinate fields. The area rises to **52.50**, yet the hull still has six vertices. The new point takes the place of (8, 7) on the boundary.

- **Add point** accepts coordinates from 0 to 10 in steps of 0.1. Press Enter in either field or click the grid. The canvas accepts up to 100 distinct points.
- **Remove last** deletes the most recently added point.
- **Remove all points** leaves a blank grid. A single point or a straight line has zero area. Perimeter and centroid appear when the points form a polygon.
- **Reset points** restores the original example and the input values.

The [browser version](https://nikolatopalov.com/work/geometry-engine/#hull-plot) uses TypeScript and SVG. It starts with the same points and reports the hull area. The Java desktop app also shows the perimeter, centroid and cursor coordinates.

## Run the calculator

Omit `--gui` to print the built-in example, or pass your own point list. The console works on machines without a display.

```sh
java -jar target/geometry-lab-1.0.0.jar "0,0;4,0;0,3;1,1"
```

The point (1, 1) lies inside the triangle, so the boundary has three vertices.

```text
Hull: 0.0,0.0;4.0,0.0;0.0,3.0
Polygon[vertices=3, area=6.0, perimeter=12.0]
Centroid: (1.3333333333333333, 1.0)
```

Change only the last point in the command to reproduce the [interactive example](https://nikolatopalov.com/work/geometry-engine/#hull-example).

| Fourth point | Position | Hull vertices | Area | Perimeter |
| --- | --- | ---: | ---: | ---: |
| `1,1` | Inside the triangle | 3 | 6 | 12 |
| `2,1.5` | On the hypotenuse | 3 | 6 | 12 |
| `4,3` | Fourth corner of a rectangle | 4 | 12 | 14 |

Run the JAR without arguments for the five-point example on the left. The right diagram shows the first row of the table.

![A five-vertex hull of area 18 and a triangular hull of area 6 with one interior point](docs/hulls.svg)

**Input format.** Quote the entire list, separate points with semicolons and write each point as `x,y`. The [parser](src/main/java/com/nikolat24/geometry/io/GeometryParser.java) accepts parentheses, decimal fractions and scientific notation. The CLI reports the index of a malformed point, exits with status 2 for invalid input and supports `--help`.

## Use the library

Save this as `Example.java` and run `java -cp target/geometry-lab-1.0.0.jar Example.java` after the Maven build.

```java
import com.nikolat24.geometry.engine.GeometryEngine;
import com.nikolat24.geometry.io.GeometryParser;

class Example {
    public static void main(String[] args) {
        var points = GeometryParser.points("0,0;4,0;4,2;0,1");
        var polygon = new GeometryEngine().hull(points);
        System.out.println(polygon.area());     // 6.0
        System.out.println(polygon.centroid()); // (2.2222222222222223, 0.7777777777777778)
    }
}
```

## Geometric conventions

- **Boundary order.** Andrew’s monotone chain takes O(*n* log *n*) time. The hull starts at the smallest *x*, breaking ties by smallest *y*, and proceeds counterclockwise. It omits duplicates and intermediate points along each edge. The first vertex appears only once.
- **Degenerate input.** `GeometryAlgorithms.convexHull` can return zero points, one point or the two extreme endpoints. [GeometryEngine.hull](src/main/java/com/nikolat24/geometry/engine/GeometryEngine.java) requires at least three boundary vertices and throws `GeometryException` otherwise.
- **Precision.** The hull uses the determinant sign computed from `BigDecimal.valueOf` for each finite coordinate. The separate `areCollinear` query and [triangle constructor](src/main/java/com/nikolat24/geometry/model/Triangle.java) apply an absolute tolerance of 10⁻⁹ to twice the area.
- **Centroids.** [Polygon](src/main/java/com/nikolat24/geometry/model/Polygon.java) expects a simple ring in boundary order. Reversing the ring changes the signed area’s sign and preserves the centroid. A zero-area ring has no area centroid. The constructor does not check for self-intersections.
- **Lines.** Parallel and coincident lines return `Optional.empty()`. The parallelism test normalizes both directions and applies a 10⁻⁹ tolerance to the sine of the angle between them. [Line2D](src/main/java/com/nikolat24/geometry/model/Line2D.java) uses decimal coefficients in *ax + by = c* for intersections, projections and distances to preserve small offsets from distant reference points. Vector and distance operations require representable double-precision results.

## Verification

[GitHub Actions](https://github.com/NikolaT24/Geometry-Java-Project/actions/workflows/verify.yml) runs **48 JUnit tests** on JDK 17 and 21. A separate [desktop check](src/test/java/com/nikolat24/geometry/app/DesktopSmoke.java) opens the packaged Swing app on a virtual display, clicks the plot, resizes the window and exercises the controls.

The [canvas tests](src/test/java/com/nikolat24/geometry/app/GeometryDesktopTest.java) check input validation, measurement updates, resizing, clearing and resetting. [Grid tests](src/test/java/com/nikolat24/geometry/app/HullModelTest.java) check the pixel-to-coordinate conversion for every position on the 0.1 grid at three scales.

The [invariant tests](src/test/java/com/nikolat24/geometry/GeometryInvariantsTest.java) generate 100 seeded point clouds. For each one, they check that every point lies on or to the left of every directed hull edge, shuffling the input preserves the hull, and taking the hull twice gives the same result. [Boundary tests](src/test/java/com/nikolat24/geometry/GeometryBoundaryTest.java) and [CLI tests](src/test/java/com/nikolat24/geometry/app/GeometryLabAppTest.java) cover numerical limits and input errors.
