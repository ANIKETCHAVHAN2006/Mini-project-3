const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const path = require("path");
const User = require("./models/user");
const Post = require("./models/post");
const app = express();
const upload = require("./utils/multerConfig");

// ===============================
// MONGODB CONNECTION
// ===============================

mongoose
    .connect("mongodb://127.0.0.1:27017/Mini-project-3")
    .then(() => {
        console.log("MongoDB connected");
    })
    .catch((err) => {
        console.log("MongoDB connection error:", err);
    });


// ===============================
// MIDDLEWARE
// ===============================

app.set("view engine", "ejs");

app.use(express.json());

app.use(
    express.urlencoded({
        extended: true
    })
);

app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));

// ===============================
// AUTHENTICATION MIDDLEWARE
// ===============================

function isLoggedIn(req, res, next) {

    const token = req.cookies.token;

    if (!token) {
        return res.redirect("/login");
    }

    try {

        const decoded = jwt.verify(
            token,
            "secretkey"
        );

        req.user = decoded;

        next();

    } catch (error) {

        return res.redirect("/login");

    }
}


// ===============================
// HOME
// ===============================

app.get("/", (req, res) => {

    res.redirect("/profile");

});


// ===============================
// REGISTER PAGE
// ===============================

app.get("/register", (req, res) => {

    res.render("register");

});


// ===============================
// REGISTER USER
// ===============================

app.post("/register", async (req, res) => {

    try {

        const {
            username,
            name,
            age,
            email,
            password
        } = req.body;


        // Check if user already exists

        const existingUser =
            await User.findOne({ email });


        if (existingUser) {

            return res.send(
                "User already exists"
            );

        }


        // Hash password

        const hashedPassword =
            await bcrypt.hash(
                password,
                10
            );


        // Create user

        await User.create({

            username,

            name,

            age,

            email,

            password: hashedPassword

        });


        // Go to login

        res.redirect("/login");

    } catch (error) {

        console.log(error);

        res.send(
            "Something went wrong"
        );

    }

});


// ===============================
// LOGIN PAGE
// ===============================

app.get("/login", (req, res) => {

    res.render("login");

});


// ===============================
// LOGIN USER
// ===============================

app.post("/login", async (req, res) => {

    try {

        const {
            email,
            password
        } = req.body;


        // Find user

        const user =
            await User.findOne({ email });


        if (!user) {

            return res.send(
                "User not found"
            );

        }


        // Compare password

        const result =
            await bcrypt.compare(
                password,
                user.password
            );


        if (!result) {

            return res.send(
                "Wrong password"
            );

        }


        // Create JWT

        const token = jwt.sign(

            {
                userId: user._id.toString(),

                email: user.email

            },

            "secretkey"

        );


        // Store JWT in cookie

        res.cookie(
            "token",
            token
        );


        // Go to profile

        res.redirect("/profile");

    } catch (error) {

        console.log(error);

        res.send(
            "Something went wrong"
        );

    }

});


// ===============================
// PROFILE
// ===============================

app.get(
    "/profile",
    isLoggedIn,
    async (req, res) => {

        try {

            // Find logged-in user

            const user =
                await User.findById(
                    req.user.userId
                );


            if (!user) {

                return res.redirect(
                    "/login"
                );

            }


            // Find user's posts

            const posts =
                await Post.find({
                    user: req.user.userId
                })
                .populate("user")
                .sort({
                    _id: -1
                });


            res.render(
                "profile",
                {
                    user,
                    posts
                }
            );

        } catch (error) {

            console.log(error);

            res.send(
                "Something went wrong"
            );

        }

    }
);


// ===============================
// LOGOUT
// ===============================

app.get("/logout", (req, res) => {

    res.cookie(
        "token",
        "",
        {
            expires: new Date(0)
        }
    );

    res.redirect("/login");

});


// ===============================
// PROFILE UPLOAD PAGE
// ===============================

app.get("/profile/upload", isLoggedIn, (req, res) => {

    res.render("profileupload");

});


// ===============================
// UPLOAD PROFILE PICTURE
// ===============================

app.post(
    "/profile/upload",
    isLoggedIn,
    upload.single("image"),
    async (req, res) => {

        try {

            if (!req.file) {

                return res.redirect("/profile");

            }


            const user =
                await User.findById(
                    req.user.userId
                );


            if (user) {

                user.profilepic =
                    req.file.filename;

                await user.save();

            }


            res.redirect("/profile");

        } catch (error) {

            console.log(error);

            res.send(
                "Could not upload profile picture"
            );

        }

    }
);


// ===============================
// CREATE POST
// ===============================

app.post(
    "/post/create",
    isLoggedIn,
    async (req, res) => {

        try {

            const {
                content
            } = req.body;


            await Post.create({

                content,

                user:
                    req.user.userId

            });


            res.redirect(
                "/profile"
            );

        } catch (error) {

            console.log(error);

            res.send(
                "Could not create post"
            );

        }

    }
);


// ===============================
// LIKE / UNLIKE POST
// ===============================

app.get(
    "/post/:id/like",
    isLoggedIn,
    async (req, res) => {

        try {

            const post =
                await Post.findById(
                    req.params.id
                );


            if (!post) {

                return res.send(
                    "Post not found"
                );

            }


            const userId =
                req.user.userId;


            // Check if already liked

            const index =
                post.likes.findIndex(
                    id =>
                        id.toString() ===
                        userId
                );


            if (index === -1) {

                // Like

                post.likes.push(
                    userId
                );

            } else {

                // Unlike

                post.likes.splice(
                    index,
                    1
                );

            }


            await post.save();


            res.redirect(
                "/profile"
            );

        } catch (error) {

            console.log(error);

            res.send(
                "Something went wrong"
            );

        }

    }
);


// ===============================
// EDIT POST PAGE
// ===============================

app.get(
    "/post/:id/edit",
    isLoggedIn,
    async (req, res) => {

        try {

            const post =
                await Post.findById(
                    req.params.id
                );


            if (!post) {

                return res.send(
                    "Post not found"
                );

            }


            // AUTHORIZATION

            if (
                post.user.toString() !==
                req.user.userId
            ) {

                return res.status(403).send(
                    "You are not authorized to edit this post"
                );

            }


            res.render(
                "edit",
                {
                    post
                }
            );

        } catch (error) {

            console.log(error);

            res.send(
                "Something went wrong"
            );

        }

    }
);


// ===============================
// UPDATE POST
// ===============================

app.post(
    "/post/:id/edit",
    isLoggedIn,
    async (req, res) => {

        try {

            const post =
                await Post.findById(
                    req.params.id
                );


            if (!post) {

                return res.send(
                    "Post not found"
                );

            }


            // AUTHORIZATION

            if (
                post.user.toString() !==
                req.user.userId
            ) {

                return res.status(403).send(
                    "You are not authorized to edit this post"
                );

            }


            post.content =
                req.body.content;


            await post.save();


            res.redirect(
                "/profile"
            );

        } catch (error) {

            console.log(error);

            res.send(
                "Something went wrong"
            );

        }

    }
);


// ===============================
// DELETE POST
// ===============================

app.post(
    "/post/:id/delete",
    isLoggedIn,
    async (req, res) => {

        try {

            const post =
                await Post.findById(
                    req.params.id
                );


            if (!post) {

                return res.send(
                    "Post not found"
                );

            }


            // AUTHORIZATION

            if (
                post.user.toString() !==
                req.user.userId
            ) {

                return res.status(403).send(
                    "You are not authorized to delete this post"
                );

            }


            await Post.findByIdAndDelete(
                req.params.id
            );


            res.redirect(
                "/profile"
            );

        } catch (error) {

            console.log(error);

            res.send(
                "Something went wrong"
            );

        }

    }
);


// ===============================
// START SERVER
// ===============================

app.listen(
    3000,
    () => {

        console.log(
            "Server running at http://localhost:3000"
        );

    }
);