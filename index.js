const express = require("express");
const app = express();
const cors = require("cors");
require("dotenv").config();
const { MongoClient, ServerApiVersion } = require("mongodb");

app.use(cors());
app.use(express.json());

const username = process.env.DB_USERNAME;
const password = process.env.DB_PASSWORD;
const db_server = process.env.DB_SERVER;

const uri = `mongodb+srv://${username}:${password}@${db_server}.mongodb.net/?appName=Cluster0`;
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

const port = 2000 || process.env.PORT;

// 💡 সমাধান ১: কালেকশন ভেরিয়েবলগুলিকে গ্লোবালি (Global Scope) সংজ্ঞায়িত করা হলো
let userCollection,
  categoriesCollection,
  servicesCollection,
  staffCollection,
  slotsCollection,
  bookingCollection,
  paymentCollection,
  reviewCollection;

// 🚀 MongoDB সংযোগ স্থাপন এবং কালেকশন ইনিশিয়ালাইজেশন
client.connect((err) => {
  if (err) {
    console.log("Something happened, cannot connect to MongoDB:", err);
  } else {
    console.log("MongoDB connected successfully");

    const database = client.db("LearningDB");

    // 💡 কালেকশন অবজেক্টগুলিকে গ্লোবাল ভেরিয়েবলে অ্যাসাইন করা হলো
    userCollection = database.collection("users");
    categoriesCollection = database.collection("categories");
    servicesCollection = database.collection("services");
    staffCollection = database.collection("staffs");
    slotsCollection = database.collection("slots");
    bookingCollection = database.collection("bookings");
    paymentCollection = database.collection("payments");
    reviewCollection = database.collection("reviews");

    // console.log("All MongoDB collections initialized.");
  }
});

// -------------------------------------------------------------
//                          API ROUTES
// -------------------------------------------------------------

app.get("/", (req, res) => {
  res.json({ message: "Server is running", code: 200, status: "true" });
});

app.post("/users", async (req, res) => {
  const user = req.body;
  const email = req.body.email;

  if (!userCollection) {
    return res.status(503).send({
      status: false,
      message: "Database connection not ready yet. Please try again.",
    });
  }

  try {
    const existingUser = await userCollection.findOne({ email });

    if (existingUser) {
      return res.status(409).send({
        status: false,
        message:
          "An user already exists with this email. Please try another email.",
      });
    }

    const result = await userCollection.insertOne(user);

    res.status(201).send({
      status: true,
      message: "User created successfully!",
      insertedId: result.insertedId,
      user: user,
    });
  } catch (error) {
    console.error("Database error while creating user:", error);
    res.status(500).send({
      status: false,
      message: "An error occurred while processing your request.",
      error: error.message,
    });
  }
});

//Login User
app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  const users = await userCollection.findOne({
    email: email.toLowerCase(),
    password,
  });

  users
    ? res.send({
        status: true,
        message: "Login Successful",
        users,
      })
    : res.send({
        status: false,
        message: "Your email or password is incorrect",
      });
});

// Get All Users
app.get("/users", async (req, res) => {
  // ⚠️ কালেকশন প্রস্তুত কিনা তা নিশ্চিত করুন
  if (!userCollection) {
    return res.status(503).send({
      status: false,
      message: "Database connection not ready. Please try again.",
    });
  }

  try {
    const users = await userCollection.find().toArray();

    // 🚀 টারনারি অপারেটর সংশোধন করা হলো: কোলন (:) এবং ফলস কন্ডিশন যোগ করা হলো
    users.length > 0
      ? res.status(200).send({
          status: true,
          message: "Users fetched successfully",
          users,
        })
      : res.status(404).send({
          // 404 Not Found ব্যবহার করা হলো যখন কোনো ইউজার পাওয়া যায় না
          status: false,
          message: "No users found in the database.",
          users: [],
        });
  } catch (error) {
    console.error("Error fetching users:", error);
    res.status(500).send({
      status: false,
      message: "An error occurred while fetching users.",
      error: error.message,
    });
  }
});

const { ObjectId } = require("mongodb");

// Get Single User
app.get("/users/:id", async (req, res) => {
  if (!userCollection) {
    return res.status(503).send({
      status: false,
      message: "Database connection not ready.",
    });
  }

  try {
    const id = req.params.id;

    // validate ObjectId
    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        status: false,
        message: "Invalid user ID format",
      });
    }

    const user = await userCollection.findOne({ _id: new ObjectId(id) });

    if (!user) {
      return res.status(404).send({
        status: false,
        message: "User not found",
      });
    }

    res.status(200).send({
      status: true,
      message: "User fetched successfully",
      user,
    });
  } catch (error) {
    res.status(500).send({
      status: false,
      message: "Failed to fetch user",
      error: error.message,
    });
  }
});

app.patch("/users/:id", async (req, res) => {
  if (!userCollection) {
    return res.status(503).send({
      status: false,
      message: "Database connection not ready.",
    });
  }

  try {
    const id = req.params.id;
    const updateDoc = {
      $set: req.body,
    };

    const result = await userCollection.updateOne(
      { _id: new ObjectId(id) },
      updateDoc
    );

    // 2. যাচাই করুন যে ইউজারটি পাওয়া গেছে এবং আপডেট করা হয়েছে
    if (result.matchedCount === 0) {
      return res.status(404).send({
        status: false,
        message: "User not found or ID is invalid.",
      });
    }

    // 3. সফল রেসপন্স পাঠান
    res.status(200).send({
      status: true,
      message: "User updated successfully",
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    // 4. কোনো ডেটাবেস বা ObjectId ত্রুটি হ্যান্ডেল করুন
    console.error("Error updating user:", error);
    res.status(500).send({
      status: false,
      message: "Failed to update user due to a server error.",
      error: error.message,
    });
  }
});

//Delete User
app.delete("/users/:id", async (req, res) => {
  if (!userCollection) {
    return res.status(503).send({
      status: false,
      message: "no user deleted",
    });
  }

  try {
    const id = req.params.id;
    const updateDoc = {
      $set: req.body,
    };

    const result = await userCollection.deleteOne(
      { _id: new ObjectId(id) },
      updateDoc
    );

    // 2. যাচাই করুন যে ইউজারটি পাওয়া গেছে এবং আপডেট করা হয়েছে
    if (result.matchedCount === 0) {
      return res.status(404).send({
        status: false,
        message: "User not found or ID is invalid.",
      });
    }

    // 3. সফল রেসপন্স পাঠান
    res.status(200).send({
      status: true,
      message: "User delate successfully",
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    // 4. কোনো ডেটাবেস বা ObjectId ত্রুটি হ্যান্ডেল করুন
    console.error("Error updating user:", error);
    res.status(500).send({
      status: false,
      message: "Failed to delate user due to a server error.",
      error: error.message,
    });
  }
});

app.listen(port, () => {
  console.log(`Learning app listening on port ${port}`);
});
